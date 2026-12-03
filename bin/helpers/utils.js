"use strict";
// Installed here rather than in runner.js: the CLI and the reporter/plugins that run inside the customer's Cypress all load this file.
try {
  require('./distrustedCaCheck').installDistrustedCaCheck();
} catch (err) {
  require('./logger').winstonLogger.debug(`Distrusted CA check failed to install: ${err && err.message}`);
}

const os = require("os");
const path = require("path");
const fs = require("fs");
const glob = require('glob');
const getmac = require('getmac').default;
const { v4: uuidv4 } = require('uuid');
const browserstack = require('browserstack-local');
const crypto = require('crypto');
const util = require('util');
const { promisify } = require('util');
const readdir = promisify(fs.readdir);
const stat = promisify(fs.stat);
const TIMEZONE = require("../helpers/timezone.json");
const { setAxiosProxy } = require('./helper');
const { isPathInsideBase } = require('./securityValidation');

const usageReporting = require("./usageReporting"),
  logger = require("./logger").winstonLogger,
  Constants = require("./constants"),
  chalk = require('chalk'),
  syncCliLogger = require("../helpers/logger").syncCliLogger,
  fileHelpers = require("./fileHelpers"),
  config = require("../helpers/config"),
  pkg = require('../../package.json'),
  transports = require('./logger').transports,
  o11yHelpers = require('../testObservability/helper/helper'),
  { OBSERVABILITY_ENV_VARS, TEST_OBSERVABILITY_REPORTER, API_URL_ENV, REMOTE_API_URL_ENV, apiUrl, remoteReporterApiUrl } = require('../testObservability/helper/constants');

const { default: axios } = require("axios");
const { shouldProcessEventForTesthub } = require("../testhub/utils");

exports.validateBstackJson = (bsConfigPath) => {
  return new Promise(function (resolve, reject) {
    try {
      logger.info(`Reading config from ${bsConfigPath}`);
      // browserstack.json is a pure-JSON config, so parse it as data rather than
      // require()-ing it (require executes any JS the file contains — a
      // PR-supplied .js config would run arbitrary code, APS-19008). Also require
      // a .json extension and that the file resolves inside the project root so a
      // crafted --config-file cannot point outside the project or at a script.
      // nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- this resolve IS the traversal guard: the path is normalized here so the .json-extension + isPathInsideBase() containment checks below can reject anything outside the project root.
      const resolvedPath = path.resolve(bsConfigPath);
      if (path.extname(resolvedPath).toLowerCase() !== ".json") {
        return reject(`Invalid browserstack.json file. Error : config file must be a .json file.`);
      }
      if (!isPathInsideBase(resolvedPath, process.cwd())) {
        return reject(`Invalid browserstack.json file. Error : config file must be inside the project directory.`);
      }
      if (!fs.existsSync(resolvedPath)) {
        return reject(
          "Couldn't find the browserstack.json file at \"" +
            bsConfigPath +
            '". Please use --config-file <path to browserstack.json>.'
        );
      }
      let bsConfig = JSON.parse(fs.readFileSync(resolvedPath, "utf8"));
      bsConfig = exports.normalizeTestReportingConfig(bsConfig);
      resolve(bsConfig);
    } catch (e) {
      reject(`Invalid browserstack.json file. Error : ${e.message}`);
    }
  });
};

exports.getErrorCodeFromMsg = (errMsg) => {
  let errorCode = null;
  switch (errMsg) {
    case Constants.validationMessages.EMPTY_BROWSERSTACK_JSON:
      errorCode = 'bstack_json_invalid_empty';
      break;
    case Constants.validationMessages.INCORRECT_AUTH_PARAMS:
      errorCode = 'bstack_json_invalid_missing_keys';
      break;
    case Constants.validationMessages.EMPTY_BROWSER_LIST:
      errorCode = 'bstack_json_invalid_no_browsers';
      break;
    case Constants.validationMessages.EMPTY_RUN_SETTINGS:
      errorCode = 'bstack_json_invalid_no_run_settings';
      break;
    case Constants.validationMessages.EMPTY_CYPRESS_PROJ_DIR:
      errorCode = 'bstack_json_invalid_no_cypress_proj_dir';
      break;
    case Constants.validationMessages.EMPTY_CYPRESS_CONFIG_FILE:
      errorCode = 'bstack_json_invalid_no_cypress_config_file';
      break;
    case Constants.validationMessages.INVALID_DEFAULT_AUTH_PARAMS:
      errorCode = 'bstack_json_default_auth_keys';
      break;
    case Constants.validationMessages.INVALID_PARALLELS_CONFIGURATION:
      errorCode = 'invalid_parallels_specified';
      break;
    case Constants.validationMessages.INVALID_LOCAL_IDENTIFIER:
      errorCode = 'invalid_local_identifier';
      break;
    case Constants.validationMessages.INVALID_CLI_LOCAL_IDENTIFIER:
      errorCode = 'invalid_local_identifier';
      break;
    case Constants.validationMessages.INVALID_LOCAL_MODE:
      errorCode = 'invalid_local_mode';
      break;
    case Constants.validationMessages.INVALID_LOCAL_CONFIG_FILE:
      errorCode = 'invalid_local_config_file';
      break;
    case Constants.validationMessages.LOCAL_NOT_SET:
      errorCode = 'cypress_json_base_url_no_local';
      break;
    case Constants.validationMessages.INCORRECT_DIRECTORY_STRUCTURE:
      errorCode = 'invalid_directory_structure';
      break;
    case Constants.validationMessages.INVALID_CYPRESS_CONFIG_FILE:
      errorCode = 'invalid_cypress_config_file';
      break;
    case Constants.validationMessages.INVALID_LOCAL_ASYNC_ARGS:
      errorCode = 'invalid_local_async_args';
      break;
    case Constants.validationMessages.INVALID_GEO_LOCATION:
      errorCode = 'invalid_geo_location';
      break;
    case Constants.validationMessages.ACCESSIBILITY_CYPRESS_VERSION_UNSUPPORTED:
      errorCode = 'accessibility_cypress_version_unsupported';
      break;
    case Constants.validationMessages.NOT_ALLOWED_GEO_LOCATION_AND_LOCAL_MODE:
      errorCode = 'not_allowed_geo_location_and_local_mode';
      break;
    case Constants.validationMessages.HOME_DIRECTORY_NOT_FOUND:
      errorCode = 'home_directory_not_found';
      break;
    case Constants.validationMessages.HOME_DIRECTORY_NOT_A_DIRECTORY:
      errorCode = 'home_directory_not_a_directory';
      break;
    case Constants.validationMessages.CYPRESS_CONFIG_FILE_NOT_PART_OF_HOME_DIRECTORY:
      errorCode = 'cypress_config_file_not_part_of_home_directory';
      break;
  }
  if (
    errMsg.includes("Please use --config-file <path to browserstack.json>.")
  ) {
    errorCode = "bstack_json_path_invalid";
  } else if (errMsg.includes("Invalid browserstack.json file.")) {
    errorCode = "bstack_json_invalid";
  }
  return errorCode;
};

exports.getErrorCodeFromErr = (err) => {
  let errorCode = null;
  if (err.code === "SyntaxError") {
    errorCode = "bstack_json_parse_error";
  } else if (err.code === "EACCES") {
    errorCode = "bstack_json_no_permission";
  } else {
    errorCode = "bstack_json_invalid_unknown";
  }
  return errorCode;
};

exports.sendUsageReport = (
  bsConfig,
  args,
  message,
  message_type,
  error_code,
  data,
  rawArgs
) => {
  usageReporting.send({
    cli_args: args,
    message: message,
    message_type: message_type,
    error_code: error_code,
    bstack_config: bsConfig,
    data,
    raw_args: rawArgs
  });
};

exports.setUsageReportingFlag = (bsConfig, disableUsageReporting) => {
  if (
    disableUsageReporting === undefined &&
    bsConfig &&
    bsConfig["disable_usage_reporting"] != undefined
  ) {
    process.env.DISABLE_USAGE_REPORTING = bsConfig["disable_usage_reporting"];
  } else {
    process.env.DISABLE_USAGE_REPORTING = disableUsageReporting;
  }
  logger.debug(`Setting disable_usage_reporting flag as ${process.env.DISABLE_USAGE_REPORTING}`);
};

exports.getParallels = (bsConfig, args) => {
  return args.parallels || bsConfig['run_settings']['parallels'];
}

exports.setParallels = (bsConfig, args, numOfSpecs) => {
  if (!this.isUndefined(args.parallels)) {
    bsConfig["run_settings"]["parallels"] = args.parallels;
  }
  let browserCombinations = this.getBrowserCombinations(bsConfig);
  let maxParallels = browserCombinations.length * numOfSpecs;
  if (numOfSpecs <= 0) {
    bsConfig['run_settings']['parallels'] = browserCombinations.length;
    bsConfig['run_settings']['specs_count'] = numOfSpecs;
    return;
  }
  if (bsConfig['run_settings']['parallels'] > maxParallels && bsConfig['run_settings']['parallels'] != -1 ) {
    logger.warn(
      `Using ${maxParallels} machines instead of ${bsConfig['run_settings']['parallels']} that you configured as there are ${numOfSpecs} specs to be run on ${browserCombinations.length} browser combinations.`
    );
    bsConfig['run_settings']['parallels'] = maxParallels;
    bsConfig['run_settings']['specs_count'] = numOfSpecs;
  }
};

exports.warnSpecLimit = (bsConfig, args, specFiles, rawArgs, buildReportData) => {
  let expectedCharLength = specFiles.join("").length + Constants.METADATA_CHAR_BUFFER_PER_SPEC * specFiles.length;
  let parallels = bsConfig.run_settings.parallels;
  let combinations = this.getBrowserCombinations(bsConfig).length;
  let parallelPerCombination = parallels > combinations ? Math.floor(parallels / combinations) : 1;
  let expectedCharLengthPerParallel = Math.floor(expectedCharLength / parallelPerCombination);
  if (expectedCharLengthPerParallel > Constants.SPEC_TOTAL_CHAR_LIMIT) {
    logger.warn(Constants.userMessages.SPEC_LIMIT_WARNING);
    this.sendUsageReport(
      bsConfig,
      args,
      Constants.userMessages.SPEC_LIMIT_WARNING,
      Constants.messageTypes.WARNING,
      null,
      buildReportData,
      rawArgs
    );
  }
 }

exports.setDefaults = (bsConfig, args) => {
  // setting setDefaultAuthHash to {} if not present and set via env variables or via args.
  if (this.isUndefined(bsConfig['auth']) && (!this.isUndefined(args.username) || !this.isUndefined(process.env.BROWSERSTACK_USERNAME))) {
    bsConfig['auth'] = {};
  }

  // setting npm_dependencies to {} if not present
  if (bsConfig.run_settings && this.isUndefined(bsConfig.run_settings.npm_dependencies)) {
    bsConfig.run_settings.npm_dependencies = {}
  }

  // setting win_npm_dependencies to {} if not present
  if (bsConfig.run_settings && this.isUndefined(bsConfig.run_settings.win_npm_dependencies)) {
    bsConfig.run_settings.win_npm_dependencies = {}
  }

  // setting mac_npm_dependencies to {} if not present
  if (bsConfig.run_settings && this.isUndefined(bsConfig.run_settings.mac_npm_dependencies)) {
    bsConfig.run_settings.mac_npm_dependencies = {}
  }

  // setting connection_settings to {} if not present
  if (this.isUndefined(bsConfig.connection_settings)) {
    bsConfig.connection_settings = {};
  }

  // setting cache_dependencies to true if not present
  if (bsConfig.run_settings && this.isUndefined(bsConfig.run_settings.cache_dependencies)) {
    bsConfig.run_settings.cache_dependencies = true;
  }

}

exports.setUsername = (bsConfig, args) => {
  if (!this.isUndefined(args.username)) {
    bsConfig["auth"]["username"] = args.username;
    logger.debug(`Reading username from command line = ${args.username}`);
  } else if (!this.isUndefined(process.env.BROWSERSTACK_USERNAME)) {
    bsConfig["auth"]["username"] = process.env.BROWSERSTACK_USERNAME;
    logger.info(
      "Reading username from the environment variable BROWSERSTACK_USERNAME"
    );
  }
};

exports.setAccessKey = (bsConfig, args) => {
  if (!this.isUndefined(args.key)) {
    bsConfig["auth"]["access_key"] = args.key;
    logger.debug("Reading access_key from command line");
  } else if (!this.isUndefined(process.env.BROWSERSTACK_ACCESS_KEY)) {
    bsConfig["auth"]["access_key"] = process.env.BROWSERSTACK_ACCESS_KEY;
    logger.info(
      "Reading access key from the environment variable BROWSERSTACK_ACCESS_KEY"
    );
  }
};

exports.setBuildName = (bsConfig, args) => {
  if (!this.isUndefined(args["build-name"])) {
    logger.debug(`Reading build name from command line = ${args["build-name"]}`);
    bsConfig["run_settings"]["build_name"] = args["build-name"];
  }
};

exports.searchForOption = (option) => {
  return (process.argv.indexOf(option) > -1);
}

exports.verifyCypressConfigFileOption = () => {
  let ccfOptionsSet = (this.searchForOption('-ccf') || this.searchForOption('--ccf'));
  let cypressConfigFileSet = (this.searchForOption('-cypress-config-file') || this.searchForOption('--cypress-config-file'));
  let cypressConfigOptionsSet = (this.searchForOption('-cypressConfigFile') || this.searchForOption('--cypressConfigFile'));
  return (ccfOptionsSet || cypressConfigFileSet || cypressConfigOptionsSet);
}

//  TODO: Remove when cleaningup cypress_proj_dir
//
// 1. Remove demand from runner.js for --ccf option.
// 2. Remove the strict check functions: verifyCypressConfigFileOption
// 3. Just use the args.cypressConfigFile for checking the value for cypress config file.
exports.setCypressConfigFilename = (bsConfig, args) => {
  let userProvidedCypessConfigFile = this.verifyCypressConfigFileOption();

  bsConfig.run_settings.userProvidedCypessConfigFile = (userProvidedCypessConfigFile || (!this.isUndefined(bsConfig.run_settings.cypress_config_file)));

  if ((userProvidedCypessConfigFile || this.isUndefined(bsConfig.run_settings.cypress_config_file)) && !this.isUndefined(args.cypressConfigFile)) {
    bsConfig.run_settings.cypress_config_file = args.cypressConfigFile;
    bsConfig.run_settings.cypress_config_filename = path.basename(args.cypressConfigFile);
  } else if (!this.isUndefined(bsConfig.run_settings.cypress_config_file)) {
    bsConfig.run_settings.cypress_config_filename = path.basename(bsConfig.run_settings.cypress_config_file);
  }

  if (bsConfig.run_settings.userProvidedCypessConfigFile){
    bsConfig.run_settings.cypressConfigFilePath = bsConfig.run_settings.cypress_config_file;
    bsConfig.run_settings.cypressProjectDir = path.dirname(bsConfig.run_settings.cypress_config_file);
  } else {
    logger.debug(`Looks like cypress config file was not provided. Looking for ${Constants.CYPRESS_CONFIG_FILE_NAMES.join(", ")} files at ${process.cwd()}`);
    for (const possibleCypressFileName of Constants.CYPRESS_CONFIG_FILE_NAMES) {
      let directoryPath = !this.isUndefined(bsConfig.run_settings.cypress_proj_dir) ? bsConfig.run_settings.cypress_proj_dir :  process.cwd();
      if (directoryPath.endsWith("/")) {
        directoryPath = directoryPath.slice(0,-1);
      }
      if (fs.existsSync(path.join(directoryPath, possibleCypressFileName))) {
        bsConfig.run_settings.cypressConfigFilePath = `${directoryPath}/${possibleCypressFileName}`;
        bsConfig.run_settings.cypress_config_file = `${directoryPath}/${possibleCypressFileName}`;
        bsConfig.run_settings.cypress_config_filename = path.basename(bsConfig.run_settings.cypress_config_file);
        bsConfig.run_settings.cypressProjectDir = directoryPath;
        break;
      }
    }
  }

  logger.debug(`Setting cypress config file path = ${bsConfig.run_settings.cypressConfigFilePath}`);
  logger.debug(`Setting cypress project dir = ${bsConfig.run_settings.cypressProjectDir}`);
}

exports.setCypressTestSuiteType = (bsConfig) => {
  for (const possibleCypressFileName of Constants.CYPRESS_CONFIG_FILE_NAMES) {
    if (bsConfig.run_settings.cypressConfigFilePath &&
        typeof(bsConfig.run_settings.cypressConfigFilePath) === 'string' &&
        (path.extname(bsConfig.run_settings.cypressConfigFilePath) == path.extname(possibleCypressFileName) || bsConfig.run_settings.cypressConfigFilePath.endsWith(possibleCypressFileName))) {
          bsConfig.run_settings.cypressTestSuiteType = Constants.CYPRESS_CONFIG_FILE_MAPPING[possibleCypressFileName].type;
          break;
    }
  }

  if (this.isUndefined(bsConfig.run_settings.cypressTestSuiteType)) {
    bsConfig.run_settings.cypressTestSuiteType = Constants.CYPRESS_V9_AND_OLDER_TYPE;
  }

  logger.debug(`Setting cypress test suite type as ${bsConfig.run_settings.cypressTestSuiteType}`);
}

exports.setCypressNpmDependency = (bsConfig) => {
  const runSettings = bsConfig.run_settings;
  if (runSettings.npm_dependencies !== undefined &&
    Object.keys(runSettings.npm_dependencies).length !== 0 &&
    typeof runSettings.npm_dependencies === 'object') {
    if (!("cypress" in runSettings.npm_dependencies) && runSettings.cypressTestSuiteType === Constants.CYPRESS_V10_AND_ABOVE_TYPE) {
      logger.warn("Missing cypress not found in npm_dependencies");
      if("cypress_version" in runSettings){
        runSettings.npm_dependencies.cypress = `^${runSettings.cypress_version.toString().split(".")[0]}`;
      } else if (runSettings.cypressTestSuiteType === Constants.CYPRESS_V10_AND_ABOVE_TYPE)  {
        runSettings.npm_dependencies.cypress = "latest";
      }
      logger.warn(`Adding cypress version ${runSettings.npm_dependencies.cypress} in npm_dependencies`);
    }
  }
}

exports.verifyGeolocationOption = () => {
  let glOptionsSet = (this.searchForOption('-gl') || this.searchForOption('--gl'));
  let geoHyphenLocationOptionsSet = (this.searchForOption('-geo-location') || this.searchForOption('--geo-location'));
  let geoLocationOptionsSet = (this.searchForOption('-geolocation') || this.searchForOption('--geolocation'));
  return (glOptionsSet || geoHyphenLocationOptionsSet || geoLocationOptionsSet);
}

exports.setGeolocation = (bsConfig, args) => {
  let userProvidedGeolocation = this.verifyGeolocationOption();
  bsConfig.run_settings.userProvidedGeolocation = (userProvidedGeolocation || (!this.isUndefined(bsConfig.run_settings.geolocation)));

  if (userProvidedGeolocation && !this.isUndefined(args.geolocation)) {
      bsConfig.run_settings.geolocation = args.geolocation;
  }

  if (this.isUndefined(bsConfig.run_settings.geolocation)){
    bsConfig.run_settings.geolocation = null;
  } else {
    bsConfig.run_settings.geolocation = bsConfig.run_settings.geolocation.toUpperCase();
  }
  logger.debug(`Setting geolocation = ${bsConfig.run_settings.geolocation}`);
}

exports.isSpecTimeoutArgPassed = () => {
  return this.searchForOption('--spec-timeout') || this.searchForOption('-t');
}
exports.setSpecTimeout = (bsConfig, args) => {
  let specTimeout = null;
  if(this.isSpecTimeoutArgPassed()) {
    if(!this.isUndefined(args.specTimeout)) {
      specTimeout = args.specTimeout;
    } else {
      specTimeout = 'undefined'
    }
  } else if (!this.isUndefined(bsConfig.run_settings.spec_timeout)) {
    specTimeout = bsConfig.run_settings.spec_timeout;
  }
  bsConfig.run_settings.spec_timeout = specTimeout;
  logger.debug(`Setting spec timeout = ${specTimeout}`);
}

exports.isValidTimezone = (timezone) => this.isNotUndefined(timezone) && this.isNotUndefined(TIMEZONE[timezone])

exports.setTimezone = (bsConfig, args) => {
  let timezone = args.timezone || bsConfig.run_settings.timezone;
  let newTimezone;
  if(this.isNotUndefined(timezone)) {
    if(this.isValidTimezone(timezone)){
      newTimezone = timezone;
    } else {
      logger.error(`Invalid timezone = ${timezone}`);
      syncCliLogger.info(chalk.red(Constants.userMessages.INVALID_TIMEZONE));
      process.exit(1);
    }
  }
  bsConfig.run_settings.timezone = newTimezone;
  logger.debug(`Setting timezone = ${newTimezone}`);
}

exports.setRecordFlag = (bsConfig, args) => {
  if(!this.isUndefined(args["record"])) {
    return true;
  }
  return bsConfig.run_settings["record"];
}

exports.setRecordKeyFlag = (bsConfig, args) => {
  if(!this.isUndefined(args["record-key"])) {
    return args["record-key"];
  } else if (!this.isUndefined(process.env.CYPRESS_RECORD_KEY)) {
    return process.env.CYPRESS_RECORD_KEY;
  }
  return bsConfig.run_settings["record-key"];
}

exports.setProjectId = (bsConfig, args, cypressConfigFile) => {
  if(!this.isUndefined(args["projectId"])) {
    return args["projectId"];
  } else if(!this.isUndefined(process.env.CYPRESS_PROJECT_ID)) {
    return process.env.CYPRESS_PROJECT_ID;
  } else if(!this.isUndefined(bsConfig.run_settings["projectId"])) {
    return bsConfig.run_settings["projectId"];
  } else {
    // ignore reading cypressconfig if enforce_settings is passed
    if (this.isUndefinedOrFalse(bsConfig.run_settings.enforce_settings) && !this.isUndefined(cypressConfigFile) && !this.isUndefined(cypressConfigFile["projectId"])) {
      return cypressConfigFile["projectId"];
    }
  }
}

exports.setRecordCaps = (bsConfig, args, cypressConfigFile) => {
  bsConfig.run_settings["record"] = this.setRecordFlag(bsConfig, args);
  bsConfig.run_settings["record-key"] = this.setRecordKeyFlag(bsConfig, args);
  bsConfig.run_settings["projectId"] = this.setProjectId(bsConfig, args, cypressConfigFile);
}

exports.verifyNodeVersionOption = () => {
  let nvOptionsSet = (this.searchForOption('-nv') || this.searchForOption('--nv'));
  let nodeVersionHyphenLocationOptionsSet = (this.searchForOption('-node-version') || this.searchForOption('--node-version'));
  let nodeVersionOptionsSet = (this.searchForOption('-nodeVersion') || this.searchForOption('--nodeVersion'));
  return (nvOptionsSet || nodeVersionHyphenLocationOptionsSet || nodeVersionOptionsSet);
}

exports.setNodeVersion = (bsConfig, args) => {
  let userProvidedNodeVersion = this.verifyNodeVersionOption();
  bsConfig.run_settings.userProvidedNodeVersion = (userProvidedNodeVersion || (!this.isUndefined(bsConfig.run_settings.nodeVersion)) || (!this.isUndefined(bsConfig.run_settings.nodeversion)));

  if (bsConfig.run_settings.userProvidedNodeVersion) {
    if(!this.isUndefined(args.nodeVersion)) {
      bsConfig.run_settings.nodeVersion = args.nodeVersion;
    } else if (!this.isUndefined(bsConfig.run_settings.nodeversion)) {
      bsConfig.run_settings.nodeVersion = bsConfig.run_settings.nodeversion;
    }
  }

  if (this.isUndefined(bsConfig.run_settings.nodeVersion)) {
    bsConfig.run_settings.nodeVersion = usageReporting.get_version('node') || '';
  }

  if (bsConfig.run_settings.nodeVersion && typeof(bsConfig.run_settings.nodeVersion) === 'string' && bsConfig.run_settings.nodeVersion.charAt(0).toLowerCase() === 'v') {
    bsConfig.run_settings.nodeVersion = bsConfig.run_settings.nodeVersion.substr(1);
  }

  logger.debug(`Setting nodeVersion = ${bsConfig.run_settings.nodeVersion}`);
}

// specs can be passed from bstack configuration file
// True when the spec list for this run comes from BROWSERSTACK_RERUN_TESTS rather than
// the user's config/CLI args. Shared by setUserSpecs and getNumberOfSpecFiles so the two
// cannot drift apart — getNumberOfSpecFiles rewrites specs only for runs setUserSpecs
// actually sourced from the re-run env.
exports.isReRunSpecsSession = () => {
  return o11yHelpers.isBrowserstackInfra()
    && o11yHelpers.isTestObservabilitySession()
    && o11yHelpers.shouldReRunObservabilityTests();
}

// specs can be passed via command line args as a string
// command line args takes precedence over config
exports.setUserSpecs = (bsConfig, args) => {
  if(this.isReRunSpecsSession()) {
    // BROWSERSTACK_RERUN_TESTS arrives comma+space separated (e.g. "a.ts, b.ts"); normalise
    // like the other spec sources below, else sanitizeSpecsPattern builds "{a.ts, b.ts}" whose
    // space-prefixed brace alternatives never match and the failed-spec filter collapses.
    bsConfig.run_settings.specs = this.fixCommaSeparatedString(process.env.BROWSERSTACK_RERUN_TESTS);
    return;
  }

  let bsConfigSpecs = bsConfig.run_settings.specs;

  if (!this.isUndefined(args.specs)) {
    bsConfig.run_settings.specs = this.fixCommaSeparatedString(args.specs);
    logger.debug(`Specs provided to run using CLI argument = ${bsConfig.run_settings.specs}`);
  } else if (!this.isUndefined(bsConfigSpecs) && Array.isArray(bsConfigSpecs)) {
    bsConfig.run_settings.specs = bsConfigSpecs.join(',');
  } else if (!this.isUndefined(bsConfigSpecs) && typeof(bsConfigSpecs) == "string") {
    bsConfig.run_settings.specs = this.fixCommaSeparatedString(bsConfigSpecs);
  } else {
    bsConfig.run_settings.specs = null;
  }
}

exports.setTestEnvs = (bsConfig, args) => {
  let envKeys = {};

  if(bsConfig.run_settings.env && Object.keys(bsConfig.run_settings.env).length !== 0) {
    envKeys = bsConfig.run_settings.env;
  }

  // set env vars passed from command line args as a string
  if (!this.isUndefined(args.env)) {
    let argsEnvVars = this.fixCommaSeparatedString(args.env).split(',');
    argsEnvVars.forEach((envVar) => {
      let env = envVar.split("=");
      envKeys[env[0]] = env.slice(1,).join('=');
    });
  }

  if (Object.keys(envKeys).length === 0) {
    bsConfig.run_settings.env = null;
  } else {
    bsConfig.run_settings.env = Object.keys(envKeys).map(key => (`${key}=${envKeys[key]}`)).join(',');
  }

  logger.debug(`Setting env vars = ${bsConfig.run_settings.env}`);
}

exports.setBuildTags = (bsConfig, args) => {
  let buildTag = undefined;
  if(!this.isUndefined(args["build-tag"])) {
    buildTag = args["build-tag"];
  } else {
    buildTag = bsConfig.run_settings.build_tag;
  }
  if(!this.isUndefined(buildTag)) {
    buildTag = buildTag.toString();
  }
  bsConfig.run_settings.build_tag = buildTag;
  logger.debug(`Setting the build tag =  ${bsConfig.run_settings.build_tag}`);
};

// Called before anything is created server-side: setSystemEnvs runs after the TestHub build
// exists, so a malformed collector override would otherwise fail with a build already open.
exports.validateCollectorUrls = () => {
  // Both, because remoteReporterApiUrl() short-circuits past apiUrl() when the remote override
  // is set, which would leave a malformed general override unchecked until the first request.
  apiUrl();
  remoteReporterApiUrl();
  // Remote-only means this process keeps its built-in collector while the machine reports to
  // another one. That is correct when the built-in default has been pointed at the same
  // environment, and a silently split build when it has not. Only the host is named: the
  // path survives normalization and can carry a token.
  if (process.env[REMOTE_API_URL_ENV] && !process.env[API_URL_ENV]) {
    logger.warn(`${REMOTE_API_URL_ENV} is set without ${API_URL_ENV}: this run will create its build on the built-in collector and the remote reporter will post test results to ${new URL(remoteReporterApiUrl()).host}. Both must be the same environment.`);
  }
};

exports.setSystemEnvs = (bsConfig) => {
  let envKeys = {};

  // set env vars which are defined in system_env_vars key
  if(!this.isUndefined(bsConfig.run_settings.system_env_vars) && Array.isArray(bsConfig.run_settings.system_env_vars) && bsConfig.run_settings.system_env_vars.length) {
    let systemEnvVars = bsConfig.run_settings.system_env_vars;
    systemEnvVars.forEach((envVar) => {
      envKeys[envVar] = process.env[envVar];
    });
  }

  // set env vars which start with CYPRESS_ and cypress_
  let pattern = /^cypress_/i;
  let matchingKeys = this.getKeysMatchingPattern(process.env, pattern);
  if (matchingKeys && matchingKeys.length) {
    matchingKeys.forEach((envVar) => {
      envKeys[envVar] = process.env[envVar];
    });
  }

  try {
    const accessibilityOptions = bsConfig.run_settings.accessibilityOptions;
    envKeys['BROWSERSTACK_ACCESSIBILITY_DEBUG'] = process.env.BROWSERSTACK_ACCESSIBILITY_DEBUG;
    if (accessibilityOptions) {
      Object.keys(accessibilityOptions).forEach(key => {
        const a11y_env_key = `ACCESSIBILITY_${key.toUpperCase()}`
        if (["includeTagsInTestingScope", "excludeTagsInTestingScope"].includes(key))
          envKeys[a11y_env_key] = accessibilityOptions[key].join(";")
        else if (key === "includeIssueType")
          envKeys[a11y_env_key] = JSON.stringify(accessibilityOptions.includeIssueType).replace(/"/g, "");
        else
          envKeys[a11y_env_key] = accessibilityOptions[key];
      })
    }
  } catch (error) {
   logger.error(`Error in adding accessibility configs ${error}`)
  }

  // Remote reporter must post to this build's collector, not its package default. Kept out of the
  // try below, which swallows errors: a rejected override must fail rather than fall back silently.
  envKeys[API_URL_ENV] = remoteReporterApiUrl();

  try {
    OBSERVABILITY_ENV_VARS.forEach(key => {
      envKeys[key] = process.env[key];
    });

    let gitConfigPath = o11yHelpers.findGitConfig(process.cwd());
    if(!o11yHelpers.isBrowserstackInfra()) process.env.OBSERVABILITY_GIT_CONFIG_PATH_LOCAL = gitConfigPath;
    if(gitConfigPath) {
      const relativePathFromGitConfig = path.relative(gitConfigPath, process.cwd());
      envKeys["OBSERVABILITY_GIT_CONFIG_PATH"] = relativePathFromGitConfig ? relativePathFromGitConfig : 'DEFAULT';
    }
  } catch(e){}

  if (Object.keys(envKeys).length === 0) {
    bsConfig.run_settings.system_env_vars = null;
  } else {
    bsConfig.run_settings.system_env_vars = Object.keys(envKeys).map(key => (`${key}=${envKeys[key]}`));
  }

  logger.debug(`Setting system env vars = ${bsConfig.run_settings.system_env_vars}`);
}

exports.getKeysMatchingPattern = (obj, pattern) => {
  let matchingKeys = Object.keys(obj).filter(function(key) {
    return pattern.test(key);
  });
  return matchingKeys;
}

exports.fixCommaSeparatedString = (string) => {
  return string.split(/\s{0,},\s+/).join(',');
}

exports.isUndefined = value => (value === undefined || value === null);

exports.isNotUndefined = value => !this.isUndefined(value);

exports.isPositiveInteger = (str) => {
  if (typeof str !== 'string') {
    return false;
  }

  const num = Number(str);

  if (this.isInteger(num) && num > 0) {
    return true;
  }

  return false;
}

exports.isTrueString = value => (!this.isUndefined(value) && value.toString().toLowerCase() === 'true');

exports.isUndefinedOrFalse = value => ( this.isUndefined(value) || value.toString().toLowerCase() === 'false');

exports.isFloat = (value) => Number(value) && Number(value) % 1 !== 0;

exports.isInteger = (value) => Number.isInteger(value);

exports.nonEmptyArray = (value) => {
  if(!this.isUndefined(value) && value && value.length) {
    return true;
  }
  return false;
}

exports.isParallelValid = (value) => {
  return this.isUndefined(value) || !(isNaN(value) || this.isFloat(value) || parseInt(value, 10) === 0 || parseInt(value, 10) < -1) || value === Constants.cliMessages.RUN.DEFAULT_PARALLEL_MESSAGE;
}

exports.getUserAgent = () => {
  return `BStack-Cypress-CLI/${pkg.version} (${os.arch()}/${os.platform()}/${os.release()})`;
};

exports.isAbsolute = (configPath) => {
  return path.isAbsolute(configPath);
};

exports.getConfigPath = (configPath) => {
  return this.isAbsolute(configPath)
    ? configPath
    : path.join(process.cwd(), configPath);
};

exports.configCreated = (args) => {
  let message = Constants.userMessages.CONFIG_FILE_CREATED;
  logger.info(message);
  this.sendUsageReport(
    null,
    args,
    message,
    Constants.messageTypes.SUCCESS,
    null
  );
};

exports.exportResults = (buildId, buildUrl) => {
  let data = "BUILD_ID=" + buildId + "\nBUILD_URL=" + buildUrl;
  logger.debug("Writing build results to log/build_results.txt");
  fs.writeFileSync("log/build_results.txt", data, function (err) {
    if (err) {
      logger.warn(
        `Couldn't write BUILD_ID with value: ${buildId} to browserstack/build_results.txt`
      );
      logger.warn(
        `Couldn't write BUILD_URL with value: ${buildUrl} to browserstack/build_results.txt`
      );
    }
  });
};

exports.deleteResults = () => {
  fs.unlink("log/build_results.txt", function (err) {});
};

exports.isCypressProjDirValid = (cypressProjDir, integrationFoldDir) => {
  // Getting absolute path
  let cypressDir = path.resolve(cypressProjDir);
  let integrationFolderDir = path.resolve(integrationFoldDir);
  if (!this.isAbsolute(integrationFoldDir)) {
    integrationFolderDir = path.resolve(path.join(cypressProjDir, integrationFoldDir));
  }
  if (integrationFolderDir === cypressDir) return true;
  let parentTokens = cypressDir.split(path.sep).filter((i) => i.length);
  let childTokens = integrationFolderDir.split(path.sep).filter((i) => i.length);
  return parentTokens.every((t, i) => childTokens[i] === t);
};

exports.generateUploadParams = (bsConfig, filePath, md5data, fileDetails) => {
  let options = {
    url: config.uploadUrl,
    auth: {
      user: bsConfig.auth.username,
      password: bsConfig.auth.access_key
    },
    formData: {
      file: fs.createReadStream(filePath),
      filetype: fileDetails.filetype,
      filename: fileDetails.filename,
      zipMd5sum: md5data ? md5data : '',
    },
    headers: {
      "User-Agent": exports.getUserAgent(),
    }
  }

  if (Constants.turboScaleObj.enabled) {
    options.url = Constants.turboScaleObj.uploadUrl;
  }

  return options
}

exports.sortJsonKeys = (unordered) => {
  const ordered = Object.keys(unordered).sort().reduce(
    (obj, key) => {
      obj[key] = unordered[key];
      return obj;
    },
    {}
  );
  return ordered
}

exports.generateUploadOptions = (type, md5data, packageData) => {
  let options = {};
  switch (type) {
    case 'zip':
      options =  {
        archivePresent: true,
        md5ReturnKey: "zip_url",
        urlPresent: md5data.zipUrlPresent,
        md5Data: md5data.zip_md5sum,
        url: md5data.zipUrl,
        propogateError: true,
        fileDetails: {
          filetype: "zip",
          filename: "tests"
        },
        messages: {
          uploading: Constants.userMessages.UPLOADING_TESTS,
          uploadingSuccess: Constants.userMessages.UPLOADING_TESTS_SUCCESS
        },
        cleanupMethod: fileHelpers.deleteZip,
      }
      break;
    case 'npm':
      options = {
        archivePresent: packageData.packageArchieveCreated,
        md5ReturnKey: "npm_package_url",
        urlPresent: md5data.packageUrlPresent,
        md5Data: md5data.npm_package_md5sum,
        url: md5data.npmPackageUrl,
        propogateError: false,
        fileDetails: {
          filetype: "tar.gz",
          filename: "bstackPackages"
        },
        messages: {
          uploading: Constants.userMessages.UPLOADING_NPM_PACKAGES,
          uploadingSuccess: Constants.userMessages.UPLOADING_NPM_PACKAGES_SUCCESS
        },
        cleanupMethod: fileHelpers.deletePackageArchieve,
      }
      break;
  }
  return options;
};

exports.getLocalFlag = (connectionSettings) => {
  return (
    !this.isUndefined(connectionSettings) &&
    !this.isUndefined(connectionSettings.local) &&
    connectionSettings.local
  );
};

exports.setLocal = (bsConfig, args) => {
  if (!this.isUndefined(args.local)) {
    let local = false;
    if (String(args.local).toLowerCase() === 'true') {
      local = true;
    }
    bsConfig['connection_settings']['local'] = local;
    logger.debug(`Reading local setting from command line as ${local}`);
  } else if (!this.isUndefined(process.env.BROWSERSTACK_LOCAL)) {
    let local = false;
    if (String(process.env.BROWSERSTACK_LOCAL).toLowerCase() === 'true') {
      local = true;
    }
    bsConfig['connection_settings']['local'] = local;
    logger.info(
      'Reading local setting from the environment variable BROWSERSTACK_LOCAL'
    );
  } else if (!this.isUndefined(bsConfig['connection_settings']['local'])) {
    let local = false;
    if (String(bsConfig['connection_settings']['local']).toLowerCase() === 'true') {
      local = true;
    }
    bsConfig['connection_settings']['local'] = local;
  } else if (
    this.isUndefined(bsConfig['connection_settings']['local']) &&
    (!this.isUndefined(args.localMode) ||
      !this.isUndefined(bsConfig['connection_settings']['local_mode']))
  ) {
    bsConfig['connection_settings']['local'] = true;
    bsConfig.connection_settings.local_inferred = true;
  }
};

exports.setLocalIdentifier = (bsConfig, args) => {
  if (!this.isUndefined(args.localIdentifier)){
    bsConfig["connection_settings"]["local_identifier"] = args.localIdentifier;
    bsConfig['connection_settings']['local_mode'] = "always-on";
  } else if (!this.isUndefined(process.env.BROWSERSTACK_LOCAL_IDENTIFIER)) {
    bsConfig["connection_settings"]["local_identifier"] =
      process.env.BROWSERSTACK_LOCAL_IDENTIFIER;
    logger.info(
      "Reading local identifier from the environment variable BROWSERSTACK_LOCAL_IDENTIFIER"
    );
    bsConfig['connection_settings']['local_mode'] = 'always-on';
  } else if (
      bsConfig['connection_settings']['local'] &&
      !this.isUndefined(bsConfig["connection_settings"]["local_identifier"])
    ){
    bsConfig['connection_settings']['local_mode'] = 'always-on';
  }
};

exports.setLocalMode = (bsConfig, args) => {
  if(String(bsConfig["connection_settings"]["local"]).toLowerCase() === "true"){
    let local_mode = 'on-demand';

    let localModeUndefined= this.isUndefined(bsConfig["connection_settings"]["local_mode"]);

    if (!this.isUndefined(args.localMode)) {
      if(String(args.localMode) === "always-on"){
        local_mode = 'always-on';
      }
    } else if (!localModeUndefined && !["always-on", "on-demand"].includes(bsConfig['connection_settings']['local_mode'])) {
      bsConfig.connection_settings.user_defined_local_mode_warning = bsConfig['connection_settings']['local_mode'];
    } else if (
      !this.isUndefined(bsConfig['connection_settings']['local_mode']) &&
      String(bsConfig['connection_settings']['local_mode']).toLowerCase() ===
        'always-on'
    ) {
      local_mode = 'always-on';
    }
    bsConfig['connection_settings']['local_mode'] = local_mode;
    if (this.isUndefined(args.sync) || !args.sync ){
      bsConfig['connection_settings']['sync_inferred'] = true;
    }
    args.sync = true;

    let localModeInferred = !(this.searchForOption('--local-mode'));

    if (localModeInferred && localModeUndefined) {
      bsConfig.connection_settings.local_mode_inferred = local_mode;
    }
    logger.debug(`local_mode set to ${bsConfig.connection_settings.local_mode}`);
  }
};

exports.setupLocalTesting = (bsConfig, args, rawArgs, buildReportData) => {
  return new Promise(async (resolve, reject) => {
    if( bsConfig['connection_settings'] && bsConfig['connection_settings']['local'] && String(bsConfig['connection_settings']['local']) === "true" ){
      let localBinaryRunning = await this.checkLocalBinaryRunning(bsConfig, bsConfig['connection_settings']['local_identifier']);
      let localIdentifierRunning;
      if (localBinaryRunning['should_spawn_binary'] == true) {
        localIdentifierRunning = false;
        if(this.isUndefined(bsConfig["connection_settings"]["local_identifier"])) {
          bsConfig["connection_settings"]["local_identifier"] = this.generateLocalIdentifier(bsConfig['connection_settings']['local_mode']);
        }
      } else {
        localIdentifierRunning = true;
        process.env.BSTACK_CYPRESS_LOCAL_BINARY_ALREADY_RUNNING = "true"; // shows message when binary is not spawned by the CLI process
        process.env.BSTACK_CYPRESS_LOCAL_BINARY_RUNNING = "true";
      }
      if (!localIdentifierRunning){
        logger.debug(`Local binary with identifier ${bsConfig["connection_settings"]["local_identifier"]} not running. Starting a new connection.`);
        bsConfig.connection_settings.usedAutoLocal = true;
        var bs_local = this.getLocalBinary();
        var bs_local_args = this.setLocalArgs(bsConfig, args);
        let that = this;
        logger.info('Setting up Local testing...');
        bs_local.start(bs_local_args, function (localStartError) {
          if (that.isUndefined(localStartError)) {
            process.env.BSTACK_CYPRESS_LOCAL_BINARY_RUNNING = "true";
            resolve(bs_local);
          } else {
            logger.debug(`Error occured while starting a new Local connection with error :`,localStartError);
            let message = `name: ${localStartError.name}, message: ${localStartError.message}, extra: ${localStartError.extra}`,
                errorCode = "local_start_error";
            that.sendUsageReport(
              bsConfig,
              args,
              message,
              Constants.messageTypes.ERROR,
              errorCode,
              buildReportData,
              rawArgs
            );
            reject(Constants.userMessages.LOCAL_START_FAILED);
          }
        });
      } else {
        resolve();
      }
    } else {
      resolve();
    }
  });
};

exports.stopLocalBinary = (bsConfig, bs_local, args, rawArgs, buildReportData) => {
  return new Promise(async (resolve, reject) => {
    if (!this.isUndefined(bs_local) && bs_local.isRunning() && bsConfig['connection_settings'] && bsConfig['connection_settings']['local_mode'].toLowerCase() != "always-on") {
      let that = this;
      bs_local.stop(function (localStopError) {
        if (that.isUndefined(localStopError)) {
          resolve();
        } else {
          logger.debug(`Stopping local binary failed with error`, localStopError);
          let message = `name: ${localStopError.name}, message: ${localStopError.message}, extra: ${localStopError.extra}`,
            errorCode = 'local_stop_error';
          that.sendUsageReport(
            bsConfig,
            args,
            message,
            Constants.messageTypes.ERROR,
            errorCode,
            buildReportData,
            rawArgs
          );
          resolve(Constants.userMessages.LOCAL_STOP_FAILED);
        }
      });
    } else {
      resolve();
    }
  });
};

exports.getLocalBinary = () => {
  return new browserstack.Local();
};

exports.setLocalArgs = (bsConfig, args) => {
  let local_args = {}
  local_args['key'] = bsConfig['auth']['access_key'];
  local_args['localIdentifier'] = bsConfig["connection_settings"]["local_identifier"];
  if (bsConfig["connection_settings"]["proxyHost"])
    local_args['proxyHost'] = bsConfig["connection_settings"]["proxyHost"];
  if (bsConfig["connection_settings"]["proxyPort"])
    local_args['proxyPort'] = bsConfig["connection_settings"]["proxyPort"];
  if (bsConfig["connection_settings"]["useCaCertificate"])
    local_args['useCaCertificate'] = bsConfig["connection_settings"]["useCaCertificate"];

  local_args['daemon'] = true;
  local_args['enable-logging-for-api'] = true
  local_args['source'] = `cypress:${usageReporting.cli_version_and_path(bsConfig).version}`;
  if(!this.isUndefined(bsConfig["connection_settings"]["local_config_file"])){
    local_args['config-file'] = path.resolve(bsConfig["connection_settings"]["local_config_file"]);
  }
  return local_args;
};

exports.generateLocalIdentifier = (mode) => {
  let local_identifier = undefined;
  if(mode == "always-on"){
    local_identifier = getmac();
  } else {
    local_identifier = uuidv4();
  }
  return Buffer.from(local_identifier).toString("base64");
};

exports.checkLocalBinaryRunning = (bsConfig, localIdentifier) => {
  logger.debug("Checking if local binary running");
  let options = {
    url: `${config.cypress_v1}/local_binary_running_check`,
    auth: {
      user: bsConfig.auth.username,
      password: bsConfig.auth.access_key,
    },
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': this.getUserAgent(),
    },
    body: JSON.stringify({ localIdentifier: localIdentifier}),
  };

  const axiosConfig = {
    auth: {
      username: options.auth.user,
      password: options.auth.password
    },
    headers: options.headers
  };
  setAxiosProxy(axiosConfig);

  return new Promise (async function(resolve, reject) {
      try {
        const response = await axios.post(options.url, {
          localIdentifier: localIdentifier
        }, axiosConfig);
        resolve(response.data)
      } catch (error) {
        if(error.response) {
          reject(error.response.data.message);
        }
      }
  });
};

exports.setLocalConfigFile = (bsConfig, args) => {
  if(!this.isUndefined(args.localConfigFile)){
    bsConfig['connection_settings']['local_config_file'] = args.localConfigFile;
    logger.debug(`local_config_file set to ${bsConfig['connection_settings']['local_config_file']}`);
  }
};

exports.setHeaded = (bsConfig, args) => {
  if (!this.isUndefined(args.headed) && args.headed === true) {
    bsConfig.run_settings.headless = false;
  }
  logger.debug(`headless mode set to ${bsConfig.run_settings.headless}`);
};

exports.isConflictingBooleanValues = (value1, value2) => {
  return (value1.toString() === "true" && value2.toString() === "false") || (value1.toString() === "false" && value2.toString() === "true")
};

exports.isNonBooleanValue = (value) => {
  return value.toString() !== "true" && value.toString() !== "false";
};

exports.setInteractiveCapability = (bsConfig) => {
  let interactiveDebuggingTemp = "true";
  let interactive_debugging = bsConfig.run_settings.interactive_debugging;
  let interactiveDebugging = bsConfig.run_settings.interactiveDebugging;
  if(this.isNotUndefined(interactive_debugging) && !this.isNonBooleanValue(interactive_debugging)) interactiveDebuggingTemp = interactive_debugging;
  else if(this.isNotUndefined(interactiveDebugging) && !this.isNonBooleanValue(interactiveDebugging)) interactiveDebuggingTemp = interactiveDebugging;
  logger.debug(`Setting interactiveDebugging flag to ${interactiveDebuggingTemp}`);
  bsConfig.run_settings.interactiveDebugging = interactiveDebuggingTemp;
}

exports.setNoWrap = (_bsConfig, args) => {
  if (args.noWrap === true || this.searchForOption('--no-wrap')) {
    process.env.SYNC_NO_WRAP = true;
  } else {
    process.env.SYNC_NO_WRAP = false;
  }
  logger.debug(`no-wrap set to ${process.env.SYNC_NO_WRAP}`);
}

exports.getFilesToIgnore = (runSettings, excludeFiles, logging = true) => {
  let ignoreFiles = Constants.filesToIgnoreWhileUploading;

  // exclude files asked by the user
  // args will take precedence over config file
  if (!this.isUndefined(excludeFiles)) {
    let excludePatterns = this.fixCommaSeparatedString(excludeFiles).split(',');
    ignoreFiles = ignoreFiles.concat(excludePatterns);
    if (logging) logger.info(`Excluding files matching: ${JSON.stringify(excludePatterns)}`);
  } else if (!this.isUndefined(runSettings.exclude) && runSettings.exclude.length) {
    ignoreFiles = ignoreFiles.concat(runSettings.exclude);
    if (logging) logger.info(`Excluding files matching: ${JSON.stringify(runSettings.exclude)}`);
  }

  return ignoreFiles;
}

// Perf: derive directory-pruning patterns from the ignore list.
// readdir-glob (used both by archiver.glob for tests.zip and by hashUtil for the
// spec md5 check) applies `ignore` per-entry AFTER walking, so it still descends
// into node_modules/.git/dist etc. On large monorepos that walk alone takes
// minutes ("Creating tests.zip" stalls). Its `skip` option instead prevents
// DESCENDING into matching directories. Any ignore pattern ending in '/**' is
// safe to reuse as a skip: if a directory matches '<x>/**' then every descendant
// also matches it, so pruning cannot change which files end up included.
exports.getDirectorySkipPatterns = (ignoreFiles) => {
  return (ignoreFiles || []).filter((pattern) =>
    typeof pattern === 'string' && pattern.endsWith('/**')
  );
}

// glob.sync can throw deep inside minimatch (e.g. "expand is not a function" /
// "brace_expansion_1.default is not a function") when a project force-resolves an
// incompatible 'brace-expansion'/'minimatch' major (e.g. brace-expansion@5) across the
// dependency tree via yarn resolutions / npm overrides. That crash used to abort spec
// discovery in getNumberOfSpecFiles and produce a build with 0 executed tests (or crash the
// run entirely). Degrade gracefully: log once and return no matches so the run still proceeds
// (specs are resolved on BrowserStack regardless of the local count).
let _loggedGlobFailure = false;
const safeGlobSync = (pattern, options) => {
  try {
    return glob.sync(pattern, options);
  } catch (err) {
    if (!_loggedGlobFailure) {
      _loggedGlobFailure = true;
      logger.warn(`Could not enumerate spec files locally (glob failed: ${err && err.message}). This usually means an incompatible 'brace-expansion'/'minimatch' version was forced via package resolutions/overrides. Continuing — specs will be resolved on BrowserStack; local parallelisation may be reduced.`);
    }
    return [];
  }
};
exports.safeGlobSync = safeGlobSync;

exports.getNumberOfSpecFiles = (bsConfig, args, cypressConfig, turboScaleSession=false) => {
  try {
  let defaultSpecFolder
  let testFolderPath
  let globCypressConfigSpecPatterns = []
  let globSearchPattern = this.sanitizeSpecsPattern(bsConfig.run_settings.specs);
  let ignoreFiles = args.exclude || bsConfig.run_settings.exclude

  if (bsConfig.run_settings.cypressTestSuiteType === Constants.CYPRESS_V10_AND_ABOVE_TYPE) {
    defaultSpecFolder = Constants.DEFAULT_CYPRESS_10_SPEC_PATH
    testFolderPath = defaultSpecFolder
    // Read cypress config if enforce_settings is not present
    if(this.isUndefinedOrFalse(bsConfig.run_settings.enforce_settings) && !this.isUndefined(cypressConfig) && !this.isUndefined(cypressConfig.e2e)) {
      if(!this.isUndefined(cypressConfig.e2e.specPattern)) {
        globCypressConfigSpecPatterns = Array.isArray(cypressConfig.e2e.specPattern) ?
          cypressConfig.e2e.specPattern : [cypressConfig.e2e.specPattern];
      } else {
        globCypressConfigSpecPatterns = [`${testFolderPath}/**/*.+(${Constants.specFileTypes.join("|")})`]
      }
    } else {
      // if not able read cypress config
      // use bstack specs arg(existing logic, which is not correct) if bstack specs arg not provided check for cypress/e2e folder
      globCypressConfigSpecPatterns = globSearchPattern ? [globSearchPattern] : [`${testFolderPath}/**/*.+(${Constants.specFileTypes.join("|")})`]
      const filesMatched = [];
      globCypressConfigSpecPatterns.forEach(specPattern => {
        filesMatched.push(
          ...safeGlobSync(specPattern, {
            cwd: bsConfig.run_settings.cypressProjectDir, matchBase: true, ignore: ignoreFiles
          })
        );
      });
      if (!filesMatched.length) {
        // if no files found under cypress/e2e check for cypress/integration
        globCypressConfigSpecPatterns = [`${Constants.DEFAULT_CYPRESS_SPEC_PATH}/**/*.+(${Constants.specFileTypes.join("|")})`]
      }
    }
  } else {
    defaultSpecFolder = Constants.DEFAULT_CYPRESS_SPEC_PATH
    let testFolderPath = cypressConfig.integrationFolder && cypressConfig.integrationFolder !== '.' ?
      cypressConfig.integrationFolder : defaultSpecFolder;
    if(!this.isUndefined(cypressConfig.testFiles)) {
      if (Array.isArray(cypressConfig.testFiles)) {
        cypressConfig.testFiles.forEach(specPattern => {
          globCypressConfigSpecPatterns.push(`${testFolderPath}/${specPattern}`)
        });
      } else {
        globCypressConfigSpecPatterns = [`${testFolderPath}/${cypressConfig.testFiles}`]
      }
    } else {
      globCypressConfigSpecPatterns = [`${testFolderPath}/**/*.+(${Constants.specFileTypes.join("|")})`]
    }
  }

  let fileMatchedWithConfigSpecPattern = []
  globCypressConfigSpecPatterns.forEach(specPattern => {
    fileMatchedWithConfigSpecPattern.push(
      ...safeGlobSync(specPattern, {
        cwd: bsConfig.run_settings.cypressProjectDir, matchBase: true, ignore: ignoreFiles
      })
    );
  });
  fileMatchedWithConfigSpecPattern = fileMatchedWithConfigSpecPattern.map((file) => path.resolve(bsConfig.run_settings.cypressProjectDir, file))

  let files
  if (globSearchPattern) {
    let fileMatchedWithBstackSpecPattern = safeGlobSync(globSearchPattern, {
      cwd: bsConfig.run_settings.cypressProjectDir, matchBase: true, ignore: ignoreFiles
    });
    fileMatchedWithBstackSpecPattern = fileMatchedWithBstackSpecPattern.map((file) => path.resolve(bsConfig.run_settings.cypressProjectDir, file))

    files = fileMatchedWithBstackSpecPattern.filter(file => fileMatchedWithConfigSpecPattern.includes(file))
  } else {
    files = fileMatchedWithConfigSpecPattern;
  }

  logger.debug(`${files ? files.length : 0} spec files found`);

  if (turboScaleSession) {
    if (bsConfig.run_settings.cypress_config_file && bsConfig.run_settings.cypress_config_filename !== 'false') {
      const configFilePath = path.resolve(bsConfig.run_settings.cypressConfigFilePath);
      const directory = path.join(path.dirname(configFilePath), '/');
      // remove unwanted path prefix for turboscale
      files = files.map((x) => { return path.join('', x.split(directory)[1]) })
    } else {
      files = files.map((x) => { return path.join(testFolderPath, x.split(testFolderPath)[1]) })
    }

    // sanitize spec list as CLI might be running on windows
    files = files.map((x) => { return x.replaceAll("\\", "/") })
    // setting specs for turboScale as we don't have patched API for turboscale so we will rely on info from CLI
    bsConfig.run_settings.specs = files;
  } else if (this.isReRunSpecsSession() && files.length) {
    // BROWSERSTACK_RERUN_TESTS arrives as bare filenames ("a.ts,b.ts"). run_settings is
    // forwarded to the remote machines verbatim, and a bare filename does not resolve
    // against the project root there, so Cypress exits having run no spec at all. The
    // glob above already resolved them against cypressProjectDir — persist those
    // project-relative paths so the remote receives something it can resolve.
    bsConfig.run_settings.specs = files
      .map((file) => path.relative(bsConfig.run_settings.cypressProjectDir, file).replaceAll("\\", "/"))
      .join(",");
    logger.debug(`Re-run specs resolved to project-relative paths: ${bsConfig.run_settings.specs}`);
  }
  return files;
  } catch (err) {
    // Backstop: never let spec-counting crash the run. Proceed without a local count.
    logger.warn(`Could not determine spec files locally: ${err && err.message}. Continuing; specs will be resolved on BrowserStack.`);
    return [];
  }
};

exports.sanitizeSpecsPattern = (pattern) => {
  return pattern && !(pattern.includes("{") && pattern.includes("}")) && pattern.split(",").length > 1 ? "{" + pattern + "}" : pattern;
}

exports.generateUniqueHash = () => {
  const loopback = /(?:[0]{2}[:-]){5}[0]{2}/
  const interFaceList = os.networkInterfaces();
  for (let inter in interFaceList){
    for (const address of interFaceList[inter]) {
      if (loopback.test(address.mac) === false) {
        return crypto.createHash('md5').update(address.mac).digest('hex');
      };
    };
  };
};

exports.getBrowserCombinations = (bsConfig) => {
  let osBrowserArray = [];
  let osBrowser = "";
  if (bsConfig.browsers) {
    bsConfig.browsers.forEach((element) => {
      osBrowser = element.os + '-' + element.browser;
      element.versions.forEach((version) => {
        osBrowserArray.push(osBrowser + version);
      });
    });
  }
  return osBrowserArray;
};
exports.capitalizeFirstLetter = (stringToCapitalize) => {
  return stringToCapitalize && (stringToCapitalize[0].toUpperCase() + stringToCapitalize.slice(1));
};

exports.handleSyncExit = (exitCode, dashboard_url) => {
  if (exitCode === config.networkErrorExitCode) {
    syncCliLogger.info(this.getNetworkErrorMessage(dashboard_url));
  } else {
    syncCliLogger.info(Constants.userMessages.BUILD_REPORT_MESSAGE);
    syncCliLogger.info(dashboard_url);
  }
  if(o11yHelpers.isTestObservabilitySession()) {
    o11yHelpers.printBuildLink(true, exitCode);
  } else {
    process.exit(exitCode);
  }
}

exports.getNetworkErrorMessage = (dashboard_url) => {
  let message  =  Constants.userMessages.FATAL_NETWORK_ERROR + '\n'
                  + Constants.userMessages.RETRY_LIMIT_EXCEEDED + '\n'
                  + Constants.userMessages.CHECK_DASHBOARD_AT  + dashboard_url
  return chalk.red(message)
}

exports.setNetworkLogs = (bsConfig) => {
  let capture_content = null
  if(
    (bsConfig.run_settings.networkLogs == 'true' || bsConfig.run_settings.networkLogs == true)
    || (bsConfig.run_settings.network_logs == 'true' || bsConfig.run_settings.network_logs == true)
  ) {
    bsConfig.run_settings.networkLogs = 'true'
    bsConfig.run_settings.network_logs = 'true'
    if (
      this.isNotUndefined(bsConfig.run_settings.networkLogsOptions)
      && typeof(bsConfig.run_settings.networkLogsOptions) === "object"
    ){
      if (
        bsConfig.run_settings.networkLogsOptions.captureContent == 'true'
        || bsConfig.run_settings.networkLogsOptions.captureContent == true
        || bsConfig.run_settings.networkLogsOptions.capture_content == 'true'
        || bsConfig.run_settings.networkLogsOptions.capture_content == true
      ) {
        capture_content = 'true'
      } else {
        capture_content = 'false'
      }
      bsConfig.run_settings.networkLogsOptions = {capture_content}
      bsConfig.run_settings.network_logs_options = {capture_content}
    } else if (
      this.isNotUndefined(bsConfig.run_settings.network_logs_options)
      && typeof(bsConfig.run_settings.network_logs_options) === "object"
    ) {
      if (
        bsConfig.run_settings.network_logs_options.captureContent == 'true'
        || bsConfig.run_settings.network_logs_options.captureContent == true
        || bsConfig.run_settings.network_logs_options.capture_content == 'true'
        || bsConfig.run_settings.network_logs_options.capture_content == true
      ){
        capture_content = 'true'
        } else {
          capture_content = 'false'
        }
        bsConfig.run_settings.networkLogsOptions = {capture_content}
        bsConfig.run_settings.network_logs_options = {capture_content}
    } else {
      bsConfig.run_settings.networkLogsOptions = null
      bsConfig.run_settings.network_logs_options = null
    }
  } else {
    bsConfig.run_settings.networkLogs = 'false'
    bsConfig.run_settings.network_logs = 'false'
    bsConfig.run_settings.networkLogsOptions = null
    bsConfig.run_settings.network_logs_options = null
  }
  logger.debug(`Networks logs value: ${bsConfig.run_settings.network_logs}`);
  logger.debug(`Networks logs options value: ${JSON.stringify(bsConfig.run_settings.network_logs_options)}`);
}

exports.versionChangedMessage = (preferredVersion, actualVersion, frameworkUpgradeMessage = '') => {
  let message = Constants.userMessages.CYPRESS_VERSION_CHANGED.replace("<preferredVersion>", preferredVersion);
  message = message.replace("<actualVersion>", actualVersion);
  frameworkUpgradeMessage = frameworkUpgradeMessage.replace('.latest', "");
  message = message.replace('<frameworkUpgradeMessage>', frameworkUpgradeMessage);
  return message
}

exports.latestSyntaxToActualVersionMessage = (latestSyntaxVersion, actualVersion, frameworkUpgradeMessage  = '') => {
  let message = Constants.userMessages.LATEST_SYNTAX_TO_ACTUAL_VERSION_MESSAGE.replace("<latestSyntaxVersion>", latestSyntaxVersion);
  message = message.replace("<actualVersion>", actualVersion);
  message = message.replace('<frameworkUpgradeMessage>', frameworkUpgradeMessage)
  return message
}

exports.checkError = (data) => {
  if (!this.isUndefined(data.error)) {
    return data.error
  }
}

exports.isJSONInvalid = (err, args) => {
  let invalid =  true

  if (err === Constants.validationMessages.INVALID_PARALLELS_CONFIGURATION && !this.isUndefined(args.parallels)) {
    return false
  }

  if (this.deleteBaseUrlFromError(err) === this.deleteBaseUrlFromError(Constants.validationMessages.LOCAL_NOT_SET)) {
    return false
  }

  if( err === Constants.validationMessages.INVALID_CLI_LOCAL_IDENTIFIER || err === Constants.validationMessages.INVALID_LOCAL_MODE ){
    return false
  }

  if( err === Constants.validationMessages.INVALID_LOCAL_ASYNC_ARGS && !this.isUndefined(args.async)) {
    return false
  }

  return invalid
}

exports.deleteBaseUrlFromError = (err) => {
  // Guard against non-string errors. This is called from the run's error handler
  // (isJSONInvalid); if a real Error object reaches it, err.replace(...) throws a secondary
  // TypeError that masks the original failure.
  if (typeof err !== 'string') return err;
  return err.replace(/To test ([\s\S]*)on BrowserStack/g, 'To test on BrowserStack');
}

exports.setBrowsers = async (bsConfig, args) => {
  return new Promise((resolve, reject) => {
    if(!this.isUndefined(args.browser)){
      try{
        bsConfig["browsers"] = []
        let browsersList = args.browser.split(',')
        browsersList.forEach((browser)=>{
          let browserHash = {}
          let osBrowserDetails =  browser.split(':')
          if (!this.isUndefined(osBrowserDetails[1])) browserHash['os'] = osBrowserDetails[1].trim()
          let browserDetails = osBrowserDetails[0].split('@')
          browserHash['browser'] = browserDetails[0].trim()
          browserHash['versions'] = []
          browserHash['versions'].push(this.isUndefined(browserDetails[1]) ? "latest" : browserDetails[1].trim())
          bsConfig["browsers"].push(browserHash)
        });
        logger.debug(`Browsers provided ${bsConfig["browsers"]}`);
      } catch(err){
        reject(Constants.validationMessages.INVALID_BROWSER_ARGS)
      }
    }
    resolve()
  });
}

exports.setConfig = (bsConfig, args) => {
  if (!this.isUndefined(args.config)) {
    bsConfig["run_settings"]["config"] = args.config
    logger.debug(`Config set to ${bsConfig["run_settings"]["config"]}`);
  }
}

exports.setVideoCliConfig = (bsConfig, videoConfig) => {
  // set cli config for video for cypress 13 and above to attain default value of true.
  if(this.isUndefined(videoConfig) || this.isUndefined(videoConfig.video) || this.isUndefined(videoConfig.videoUploadOnPasses) || this.isUndefined(bsConfig)) return;
  let user_cypress_version = (bsConfig && bsConfig.run_settings && bsConfig.run_settings.cypress_version) ? bsConfig.run_settings.cypress_version.toString() : undefined;
  let cypress_major_version = (user_cypress_version && user_cypress_version.match(/^(\d+)/)) ? user_cypress_version.split(".")[0] : undefined;
  let config_args = (bsConfig && bsConfig.run_settings && bsConfig.run_settings.config) ? bsConfig.run_settings.config : undefined;
  if(this.isUndefined(user_cypress_version) || this.isUndefined(cypress_major_version) || parseInt(cypress_major_version) >= 13 ) {
    let video_args = `video=${videoConfig.video},videoUploadOnPasses=${videoConfig.videoUploadOnPasses}`;
    config_args = this.isUndefined(config_args) ? video_args : config_args + ',' + video_args;
    logger.debug(`Setting default video true for cypress 13 and above in cli for cypress version ${user_cypress_version} with cli args - ${config_args}`)
  }
  if (bsConfig.run_settings && this.isNotUndefined(config_args)) bsConfig["run_settings"]["config"] = config_args;
}

// set configs if enforce_settings is passed
exports.setEnforceSettingsConfig = (bsConfig, args) => {
  if ( this.isUndefined(bsConfig) || this.isUndefined(bsConfig.run_settings) ) return;
  let config_args = (bsConfig && bsConfig.run_settings && bsConfig.run_settings.config) ? bsConfig.run_settings.config : undefined;
  if ( this.isUndefined(config_args) || !config_args.includes("video") ) {
    let video_args = (this.isUndefined(bsConfig.run_settings.video_config) || this.isUndefined(bsConfig.run_settings.video_config.video) || !bsConfig.run_settings.video_config.video ) ? 'video=false' : 'video=true' ;
    video_args += (this.isUndefined(bsConfig.run_settings.video_config) || this.isUndefined(bsConfig.run_settings.video_config.videoUploadOnPasses) || !bsConfig.run_settings.video_config.videoUploadOnPasses ) ? ',videoUploadOnPasses=false' : ',videoUploadOnPasses=true';
    config_args = this.isUndefined(config_args) ? video_args : config_args + ',' + video_args;
    logger.debug(`Setting video_args for enforce_settings to ${video_args}`);
  }
  if ( (bsConfig && bsConfig.run_settings && bsConfig.run_settings.baseUrl) && (this.isUndefined(config_args) || !config_args.includes("baseUrl")) ) {
    let base_url_args = 'baseUrl='+bsConfig.run_settings.baseUrl;
    config_args = this.isUndefined(config_args) ? base_url_args : config_args + ',' + base_url_args;
    logger.debug(`Setting base_url_args for enforce_settings to ${base_url_args}`);
  }
  // set specs in config of specpattern to override cypress config
  if( this.isNotUndefined(bsConfig.run_settings.specs) && bsConfig.run_settings.cypressTestSuiteType === Constants.CYPRESS_V10_AND_ABOVE_TYPE && (this.isUndefined(config_args) || !config_args.includes("specPattern"))  ) {
    // doing this only for cypress 10 and above as --spec is given precedence for cypress 9.
    let specConfigs = bsConfig.run_settings.specs;
    let spec_pattern_args = "";

    if (specConfigs && specConfigs.includes('{') && specConfigs.includes('}')) {
      if (specConfigs && !Array.isArray(specConfigs)) {
        if (specConfigs.includes(',')) {
          specConfigs = this.splitStringByCharButIgnoreIfWithinARange(specConfigs, ',', '{', '}');
        } else {
          specConfigs = [specConfigs];
        }
      }
      let ignoreFiles = args.exclude || bsConfig.run_settings.exclude
      let specFilesMatched = [];
      specConfigs.forEach(specPattern => {
        specFilesMatched.push(
          ...safeGlobSync(specPattern, {
            cwd: bsConfig.run_settings.cypressProjectDir, matchBase: true, ignore: ignoreFiles
          })
        );
      });
      logger.debug(`${specFilesMatched && specFilesMatched.length > 0 ? specFilesMatched.length : 0} spec files found with the provided specPattern for enforce_settings`);
      // If spec files were found then lets we'll load the matched spec files
      // If spec files were not found then we'll let cypress decide the loading of spec files
      spec_pattern_args = `specPattern=${JSON.stringify(specFilesMatched && specFilesMatched.length > 0 ? specFilesMatched : specConfigs)}`;
    } else {
      // if multiple specs are passed, convert it into an array.
      if(specConfigs && specConfigs.includes(',')) {
        specConfigs = JSON.stringify(specConfigs.split(','));
      }
      spec_pattern_args = `specPattern=${specConfigs}`;
    }
    config_args = this.isUndefined(config_args) ? spec_pattern_args : config_args + ',' + spec_pattern_args;
  }
  if ( this.isNotUndefined(config_args) ) bsConfig["run_settings"]["config"] = config_args;
  logger.debug(`Setting conifg_args for enforce_settings to ${config_args}`);
}

/**
 * Splits a string by a specified splitChar.
 * If leftLimiter and rightLimiter are specified then string won't be splitted if the splitChar is within the range
 *
 * @param {String} str - the string that needs to be splitted
 * @param {String} splitChar - the split string/char from which the string will be splited
 * @param {String} [leftLimiter] - the starting string/char of the range
 * @param {String} [rightLimiter] - the ending string/char of the range
 *
 * @example Example usage of splitStringByCharButIgnoreIfWithinARange.
 * // returns ["folder/A/B", "folder/{C,D}/E"]
 * utils.splitStringByCharButIgnoreIfWithinARange("folder/A/B,folder/{C,D}/E", ",", "{", "}");
 * @returns String[] | null
 */
exports.splitStringByCharButIgnoreIfWithinARange = (str, splitChar, leftLimiter, rightLimiter) => {
  if (typeof(str) !== 'string' || this.isUndefined(splitChar)) return null;

  if (this.isUndefined(leftLimiter) || this.isUndefined(rightLimiter)) return str.split(splitChar);

  let result = [];
  let buffer = '';
  let openBraceCount = 0;

  for (let i = 0; i < str.length; i++) {
    if (str[i] === leftLimiter) {
        openBraceCount++;
    } else if (str[i] === rightLimiter) {
        openBraceCount--;
    }

    if (str[i] === splitChar && openBraceCount === 0) {
        result.push(buffer);
        buffer = '';
    } else {
        buffer += str[i];
    }
  }

  if (buffer !== '') {
    result.push(buffer);
  }

  return result;
}

// blindly send other passed configs with run_settings and handle at backend
exports.setOtherConfigs = (bsConfig, args) => {
  if(shouldProcessEventForTesthub()) {
    bsConfig["run_settings"]["reporter"] = TEST_OBSERVABILITY_REPORTER;
    return;
  }

  /* Non Observability use-case */
  if (!this.isUndefined(args.reporter)) {
    bsConfig["run_settings"]["reporter"] = args.reporter;
    logger.debug(`reporter set to ${args.reporter}`);
  }
  if (!this.isUndefined(args.reporterOptions)) {
    bsConfig["run_settings"]["reporter_options"] = args.reporterOptions;
    logger.debug(`reporter-options set to ${args.reporterOptions}`);
  }
}

exports.readBsConfigJSON = (bsConfigPath) => {
  try {
    fs.accessSync(bsConfigPath, fs.constants.R_OK);
    const configContent = fs.readFileSync(bsConfigPath, 'utf-8');
    try {
      const bsConfig = JSON.parse(configContent);
      const normalizedBsConfig = exports.normalizeTestReportingConfig(bsConfig);
      return JSON.stringify(normalizedBsConfig);
    } catch (err) {
      logger.error(`Error parsing JSON from ${bsConfigPath}:`, err);
      return null;
    }
  } catch (err) {
    return null;
  }
}

exports.getCypressConfigFile = (bsConfig) => {
  try {
    let cypressConfigFile = undefined;
    if (bsConfig.run_settings.cypressTestSuiteType === Constants.CYPRESS_V10_AND_ABOVE_TYPE) {
      if (bsConfig.run_settings.cypress_config_filename.endsWith("cypress.config.js")) {
        if (bsConfig.run_settings.cypress_config_file && bsConfig.run_settings.cypress_config_filename !== 'false') {
          cypressConfigFile = require(path.resolve(bsConfig.run_settings.cypressConfigFilePath));
        } else if (bsConfig.run_settings.cypressProjectDir) {
          cypressConfigFile = require(path.join(bsConfig.run_settings.cypressProjectDir, bsConfig.run_settings.cypress_config_filename));
        }
      } else {
        cypressConfigFile = {};
      }
    } else {
      if (bsConfig.run_settings.cypress_config_file && bsConfig.run_settings.cypress_config_filename !== 'false') {
        cypressConfigFile = JSON.parse(fs.readFileSync(bsConfig.run_settings.cypressConfigFilePath))
      } else if (bsConfig.run_settings.cypressProjectDir) {
        cypressConfigFile = JSON.parse(fs.readFileSync(path.join(bsConfig.run_settings.cypressProjectDir, bsConfig.run_settings.cypress_config_filename)));
      }
    }
    return cypressConfigFile;
  } catch (err) {
    return {}
  }
}

exports.setCLIMode = (bsConfig, args) => {
  args.sync = true;
  if(!this.isUndefined(args.async) && args.async){
    args.sync = false;
  }
  logger.debug(`sync mode set to ${args.sync}`);
}

exports.formatRequest = (err, resp, body) => {
  return {
    err,
    status: resp ? resp.status : null,
    body: body ? util.format('%j', body) : null
  }
}

exports.setDebugMode = (args) => {
  if(args.cliDebug || String(process.env.DEBUG).toLowerCase() === 'true'){
    args.cliDebug ?
      logger.info("CLI is running with the --cli-debug argument. Running CLI in the debug mode...") :
      logger.info("DEBUG environment variable set to 'true'. Running CLI in the debug mode...") ;
    transports.loggerConsole.level = 'debug';
    return;
  }

  transports.loggerConsole.level = 'info';
}


exports.stopBrowserStackBuild = async (bsConfig, args, buildId, rawArgs, buildReportData = null) => {
  let that = this;

  let url = config.buildStopUrl + buildId;
  let options = {
    url: url,
    auth: {
      username: bsConfig["auth"]["username"],
      password: bsConfig["auth"]["access_key"],
    },
    headers: {
      'User-Agent': that.getUserAgent(),
    },
  };

  const axiosConfig = {
    auth: options.auth,
    headers: options.headers
  };
  setAxiosProxy(axiosConfig);

  if (Constants.turboScaleObj.enabled) {
    options.url = `${config.turboScaleBuildsUrl}/${buildId}/stop`;
  }

  let message = null;
  let messageType = null;
  let errorCode = null;
  let build = null;

  try {
    const response = await axios.post(options.url, {}, axiosConfig);

    build = response.data;
    if (response.status == 299) {
      messageType = Constants.messageTypes.INFO;
      errorCode = 'api_deprecated';

      if (build) {
        message = build.message;
        logger.info(message);
      } else {
        message = Constants.userMessages.API_DEPRECATED;
        logger.info(message);
      }
    } else if (response.status !== 200) {
      messageType = Constants.messageTypes.ERROR;
      errorCode = 'api_failed_build_stop';

      if (build) {
        message = `${
          Constants.userMessages.BUILD_STOP_FAILED
        } with error: \n${JSON.stringify(build, null, 2)}`;
        logger.error(message);
        if (build.message === 'Unauthorized') errorCode = 'api_auth_failed';
      } else {
        message = Constants.userMessages.BUILD_STOP_FAILED;
        logger.error(message);
      }
    } else {
      messageType = Constants.messageTypes.SUCCESS;
      message = `${JSON.stringify(build, null, 2)}`;
      logger.info(message);
    }
  } catch(err) {
    if(err.response) {
      message = `${
        Constants.userMessages.BUILD_STOP_FAILED
      } with error: ${err.response.data.message}`;
      messageType = Constants.messageTypes.ERROR;
      errorCode = 'api_failed_build_stop';
      logger.error(message);
    }
  } finally {
      that.sendUsageReport(bsConfig, args, message, messageType, errorCode, buildReportData, rawArgs);
  }
}

exports.setProcessHooks = (buildId, bsConfig, bsLocal, args, buildReportData) => {
  let bindData = {
    buildId: buildId,
    bsConfig: bsConfig,
    bsLocalInstance: bsLocal,
    args: args,
    buildReportData: buildReportData
  }
  process.on('SIGINT', processExitHandler.bind(this, bindData));
  process.on('SIGTERM', processExitHandler.bind(this, bindData));
  process.on('SIGBREAK', processExitHandler.bind(this, bindData));
  process.on('uncaughtException', processExitHandler.bind(this, bindData));
}


exports.setO11yProcessHooks = (() => {
  let bindData = {};
  let handlerAdded = false;
  return (buildId, bsConfig, bsLocal, args, buildReportData) => {
    bindData.buildId = buildId;
    bindData.bsConfig = bsConfig;
    bindData.bsLocal = bsLocal;
    bindData.args = args;
    bindData.buildReportData = buildReportData;
    if (handlerAdded) return;
    handlerAdded = true;
    process.on('beforeExit', processO11yExitHandler.bind(this, bindData));
  }
})()

async function processExitHandler(exitData){
  logger.warn(Constants.userMessages.PROCESS_KILL_MESSAGE);
  await this.stopBrowserStackBuild(exitData.bsConfig, exitData.args, exitData.buildId, null, exitData.buildReportData);
  await this.stopLocalBinary(exitData.bsConfig, exitData.bsLocalInstance, exitData.args, null, exitData.buildReportData);
  await o11yHelpers.printBuildLink(true);
  process.exit(0);
}

async function processO11yExitHandler(exitData){
  if (exitData.buildId) {
    await o11yHelpers.printBuildLink(false);
  } else {
    await o11yHelpers.printBuildLink(true);
  }
}

exports.fetchZipSize = (fileName) => {
  try {
    let stats = fs.statSync(fileName)
    return stats.size; // in bytes
  }
  catch(err) {
    return 0;
  }
}

const getDirectorySize = async function(dir, deadline) {
  try{
    // Perf: this telemetry-only walk recursively stats every file (it is
    // pointed at node_modules in runs.js). On large monorepos it blocked the pipeline
    // between archiving and uploading for tens of seconds. Stop descending once the
    // deadline passes — folder size is best-effort telemetry, never worth stalling a run.
    if (deadline && Date.now() > deadline) {
      return 0;
    }
    const subdirs = (await readdir(dir));
    const files = await Promise.all(subdirs.map(async (subdir) => {
      const res = path.resolve(dir, subdir);
      const s = (await stat(res));
      return s.isDirectory() ? getDirectorySize(res, deadline) : (s.size);
    }));
    return files.reduce((a, f) => a+f, 0);
  }catch(e){
    console.log(`Error ${e}`)
    logger.debug('Failed to get file or directory.');
    return 0;
  }
};

exports.fetchFolderSize = async (dir, timeoutMs = 5000) => {
  try {
    if(fs.existsSync(dir)){
      const deadline = Date.now() + timeoutMs;
      const size = (await getDirectorySize(dir, deadline) / 1024 / 1024);
      if (Date.now() > deadline) {
        logger.debug(`Folder size calculation for ${dir} exceeded ${timeoutMs}ms; reporting partial size.`);
      }
      return size;
    }
    return 0;
  } catch (error) {
    logger.debug(`Failed to get directory size.`);
    return 0;
  }
}

exports.getVideoConfig = (cypressConfig, bsConfig = {}) => {
  let conf = {
    video: true,
    videoUploadOnPasses: true
  }

  // here if we have enforce_setting: true then cypressConfig will be {} as we are not reading cypress.config.js file in that case
  if (!this.isUndefined(bsConfig.run_settings) && !this.isUndefined(bsConfig.run_settings.video)) conf.video = bsConfig.run_settings.video;
  if (!this.isUndefined(bsConfig.run_settings) && !this.isUndefined(bsConfig.run_settings.videoUploadOnPasses)) conf.videoUploadOnPasses = bsConfig.run_settings.videoUploadOnPasses;
  if (!this.isUndefined(cypressConfig.video)) { conf.video = cypressConfig.video;}
  if (!this.isUndefined(cypressConfig.videoUploadOnPasses)){ conf.videoUploadOnPasses = cypressConfig.videoUploadOnPasses;}
  if (!this.isUndefined(cypressConfig.e2e) && !this.isUndefined(cypressConfig.e2e.video)) { conf.video = cypressConfig.e2e.video;}
  if (!this.isUndefined(cypressConfig.e2e) && !this.isUndefined(cypressConfig.e2e.videoUploadOnPasses)){ conf.videoUploadOnPasses = cypressConfig.e2e.videoUploadOnPasses;}

  // set video in cli config in case of cypress 13 or above as default value is false there.
  this.setVideoCliConfig(bsConfig,conf);
  logger.debug(`Setting video = ${conf.video}`);
  logger.debug(`Setting videoUploadOnPasses = ${conf.videoUploadOnPasses}`);
  return conf;
}

exports.getMajorVersion = (version) => {
  try {
    if (!version || !version.match(/^(\d+\.)?(\d+\.)?(\*|\d+)$/)) {
      return null;
    }

    const matches = version.match(/^(\d+\.)?(\d+\.)?(\*|\d+)$/)
    if(matches && matches.length >= 2) {
      if (!matches[1]) {
        return matches[0];
      }
      return matches[1].replace('.','');
    } else {
      return null;
    }
  } catch(error) {
    logger.debug(`Some Error occurred while fetching major version of ${version}. Returning null. Error Details: ${error}`)
    return null;
  }
}

const base64UrlDecode = (str) => {
  const base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const buffer = Buffer.from(base64, 'base64');
  return buffer.toString('utf-8');
};

exports.decodeJWTToken = (token) => {
  try{
    const parts = token.split('.');
    if (parts.length < 2) {
      throw new Error('Invalid JWT token');
    }
    const payload = JSON.parse(base64UrlDecode(parts[1]));
    return payload
  } catch (error) {
    logger.err("Error in token decoding with error:", error.message);
    return undefined;
  }
}

exports.validateAutoImportConflict = (runSettings) => {
  const constants = require('./constants');
  
  // Validate auto_import_dev_dependencies type
  if (runSettings.auto_import_dev_dependencies !== undefined && 
      typeof runSettings.auto_import_dev_dependencies !== 'boolean') {
    throw new Error(constants.validationMessages.AUTO_IMPORT_INVALID_TYPE);
  }
  
  // Skip validation if auto_import_dev_dependencies is not enabled
  if (!runSettings.auto_import_dev_dependencies) {
    return;
  }
  
  // Check if any manual npm dependency configurations have values
  const hasNpmDeps = runSettings.npm_dependencies && 
                     typeof runSettings.npm_dependencies === 'object' && 
                     Object.keys(runSettings.npm_dependencies).length > 0;
  
  const hasWinDeps = runSettings.win_npm_dependencies && 
                     typeof runSettings.win_npm_dependencies === 'object' && 
                     Object.keys(runSettings.win_npm_dependencies).length > 0;
  
  const hasMacDeps = runSettings.mac_npm_dependencies && 
                     typeof runSettings.mac_npm_dependencies === 'object' && 
                     Object.keys(runSettings.mac_npm_dependencies).length > 0;
  
  if (hasNpmDeps || hasWinDeps || hasMacDeps) {
    throw new Error(constants.validationMessages.AUTO_IMPORT_CONFLICT_ERROR);
  }
};

exports.readPackageJsonDevDependencies = (projectDir) => {
  const fs = require('fs');
  const path = require('path');
  const constants = require('./constants');
  
  const packageJsonPath = path.join(projectDir, 'package.json');
  
  try {
    const packageJsonContent = fs.readFileSync(packageJsonPath, 'utf8');
    
    // Remove BOM if present
    const cleanedContent = packageJsonContent.replace(/^\ufeff/, '');
    
    if (!cleanedContent.trim()) {
      throw new Error(constants.validationMessages.PACKAGE_JSON_MALFORMED);
    }
    
    let packageJson;
    try {
      packageJson = JSON.parse(cleanedContent);
    } catch (parseError) {
      throw new Error(constants.validationMessages.PACKAGE_JSON_MALFORMED);
    }
    
    if (typeof packageJson !== 'object' || packageJson === null || Array.isArray(packageJson)) {
      throw new Error(constants.validationMessages.PACKAGE_JSON_NOT_OBJECT);
    }
    
    // Handle missing devDependencies field
    if (packageJson.devDependencies === undefined) {
      return {};
    }
    
    // Validate devDependencies format
    if (typeof packageJson.devDependencies !== 'object' || 
        packageJson.devDependencies === null || 
        Array.isArray(packageJson.devDependencies)) {
      throw new Error(constants.validationMessages.DEVDEPS_INVALID_FORMAT);
    }
    
    return packageJson.devDependencies;
    
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(constants.validationMessages.PACKAGE_JSON_NOT_FOUND);
    } else if (error.code === 'EACCES') {
      throw new Error(constants.validationMessages.PACKAGE_JSON_PERMISSION_DENIED);
    } else if (error.message.includes(constants.validationMessages.PACKAGE_JSON_MALFORMED) ||
               error.message.includes(constants.validationMessages.PACKAGE_JSON_NOT_OBJECT) ||
               error.message.includes(constants.validationMessages.DEVDEPS_INVALID_FORMAT)) {
      throw error;
    } else {
      throw new Error(`Cannot read package.json: ${error.message}`);
    }
  }
};

exports.filterDependenciesWithRegex = (dependencies, excludePatterns) => {
  const constants = require('./constants');
  
  // Validate dependencies parameter
  if (!dependencies || typeof dependencies !== 'object' || Array.isArray(dependencies)) {
    throw new Error(constants.validationMessages.DEPENDENCIES_PARAM_INVALID);
  }
  
  // Return all dependencies if no exclusion patterns
  if (!excludePatterns) {
    return dependencies;
  }
  
  // Validate excludePatterns parameter
  if (!Array.isArray(excludePatterns)) {
    throw new Error(constants.validationMessages.EXCLUDE_DEPS_INVALID_TYPE);
  }
  
  // Validate all patterns are strings
  for (const pattern of excludePatterns) {
    if (typeof pattern !== 'string') {
      throw new Error(constants.validationMessages.EXCLUDE_DEPS_INVALID_PATTERNS);
    }
  }
  
  // If no patterns, return all dependencies
  if (excludePatterns.length === 0) {
    return dependencies;
  }
  
  const filteredDependencies = {};
  
  for (const [packageName, version] of Object.entries(dependencies)) {
    let shouldExclude = false;
    
    for (const pattern of excludePatterns) {
      // Skip empty patterns
      if (!pattern) {
        continue;
      }
      
      try {
        const regex = new RegExp(pattern);
        if (regex.test(packageName)) {
          shouldExclude = true;
          break;
        }
      } catch (regexError) {
        const errorMsg = constants.validationMessages.INVALID_REGEX_PATTERN.replace('{pattern}', pattern);
        throw new Error(errorMsg);
      }
    }
    
    if (!shouldExclude) {
      filteredDependencies[packageName] = version;
    }
  }
  
  return filteredDependencies;
};

exports.ensureBrowserstackCypressCliDependency = (npmDependencies) => {
  // Validate npmDependencies parameter
  if (npmDependencies === undefined || npmDependencies === null || 
      typeof npmDependencies !== 'object' || Array.isArray(npmDependencies)) {
    return;
  }
  
  // Check if browserstack-cypress-cli already exists
  if ("browserstack-cypress-cli" in npmDependencies) {
    return;
  }
  
  logger.warn("Missing browserstack-cypress-cli not found in npm_dependencies");
  
  // Get version from package.json (similar to getAgentVersion)
  let version = "latest";
  try {
    const packageJsonPath = path.join(__dirname, '../../package.json');
    if (fs.existsSync(packageJsonPath)) {
      version = require(packageJsonPath).version;
    }
  } catch (err) {
    logger.debug("Could not read package.json version, using 'latest'");
  }

  npmDependencies['browserstack-cypress-cli'] = version;
  logger.warn(`Adding browserstack-cypress-cli version ${version} in npm_dependencies`);
};

exports.processAutoImportDependencies = (runSettings) => {
  // Always run validation first
  exports.validateAutoImportConflict(runSettings);
  
  // Skip processing if auto_import_dev_dependencies is not enabled
  if (runSettings.auto_import_dev_dependencies != true) {
    return;
  }
  
  // Determine project directory using battle-tested logic
  let projectDir;
  if (runSettings.home_directory) {
    projectDir = runSettings.home_directory;
  } else {
    const path = require('path');
    projectDir = path.dirname(runSettings.cypressConfigFilePath);
  }
  
  // Read devDependencies from package.json
  const devDependencies = exports.readPackageJsonDevDependencies(projectDir);
  
  // Apply exclusion filters
  const filteredDependencies = exports.filterDependenciesWithRegex(devDependencies, runSettings.exclude_dependencies);
  
  // Set the npm_dependencies in runSettings
  runSettings.npm_dependencies = filteredDependencies;
  
  // Ensure browserstack-cypress-cli dependency is present when auto import is enabled
  exports.ensureBrowserstackCypressCliDependency(runSettings.npm_dependencies);
};
exports.normalizeTestReportingEnvVars = () => {
  if (!this.isUndefined(process.env.BROWSERSTACK_TEST_REPORTING)){
    process.env.BROWSERSTACK_TEST_OBSERVABILITY = process.env.BROWSERSTACK_TEST_REPORTING;
  }

  if (!this.isUndefined(process.env.BROWSERSTACK_TEST_REPORTING_DEBUG)){
    process.env.BROWSERSTACK_OBSERVABILITY_DEBUG = process.env.BROWSERSTACK_TEST_REPORTING_DEBUG;
  }
}

exports.normalizeTestReportingConfig = (bsConfig) => {
  if (!this.isUndefined(bsConfig["testReporting"])) {
    bsConfig["testObservability"] = bsConfig["testReporting"];
  }

  if (!this.isUndefined(bsConfig["testReportingOptions"])) {
    bsConfig["testObservabilityOptions"] = bsConfig["testReportingOptions"];
  }

  return bsConfig;
}
