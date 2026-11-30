const chai = require("chai"),
  chaiAsPromised = require("chai-as-promised"),
  sinon = require("sinon");

const Constants = require("../../../../bin/helpers/constants"),
  logger = require("../../../../bin/helpers/logger").winstonLogger,
  testObjects = require("../../support/fixtures/testObjects");
 
const proxyquire = require("proxyquire").noCallThru();

chai.use(chaiAsPromised);
logger.transports["console.info"].silent = true;

describe("runs", () => {
  let args = testObjects.runSampleArgs;
  let rawArgs = testObjects.runSampleRawArgs;
  let bsConfig = testObjects.sampleBsConfig;
  let bsConfigWithEnforceSettings = testObjects.sampleBsConfig;
  bsConfigWithEnforceSettings.enforce_settings = true;

  describe("handle browserstack.json not valid", () => {
    var sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
      setDebugModeStub = sandbox.stub();
      normalizeTestReportingEnvVarsStub = sandbox.stub();
      validateBstackJsonStub = sandbox.stub();
      getConfigPathStub = sandbox.stub();
      setUsageReportingFlagStub = sandbox.stub().returns(undefined);
      sendUsageReportStub = sandbox.stub().callsFake(function () {
        return "end";
      });
      getErrorCodeFromErrStub = sandbox.stub().returns("random-error-code");
      deleteResultsStub = sandbox.stub();
      readBsConfigJSONStub = sandbox.stub().returns(null);
    });

    afterEach(() => {
      sandbox.restore();
      sinon.restore();
    });

    it("send error report", () => {
      let message = "random-error";
      let messageType = Constants.messageTypes.ERROR;
      let errorCode = "random-error-code";

      const runs = proxyquire('../../../../bin/commands/runs', {
        '../helpers/utils': {
          normalizeTestReportingEnvVars: normalizeTestReportingEnvVarsStub,
          validateBstackJson: validateBstackJsonStub,
          getErrorCodeFromErr: getErrorCodeFromErrStub,
          sendUsageReport: sendUsageReportStub,
          setUsageReportingFlag: setUsageReportingFlagStub,
          getConfigPath: getConfigPathStub,
          deleteResults: deleteResultsStub,
          readBsConfigJSON: readBsConfigJSONStub,
          setDebugMode: setDebugModeStub
        },
      });

      validateBstackJsonStub.returns(Promise.reject({ message: "random-error" }));

      return runs(args, rawArgs)
        .then(function (_bsConfig) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          sinon.assert.calledOnce(getConfigPathStub);
          sinon.assert.calledOnce(getConfigPathStub);
          sinon.assert.calledOnce(validateBstackJsonStub);
          sinon.assert.calledOnce(setUsageReportingFlagStub);
          sinon.assert.calledOnce(getErrorCodeFromErrStub);
          sinon.assert.calledOnce(deleteResultsStub);
          sinon.assert.calledOnceWithExactly(
            sendUsageReportStub,
            null,
            args,
            message,
            messageType,
            errorCode,
            null,
            rawArgs
          );
        });
    });
  });

  describe("handle caps not valid", () => {
    var sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
      normalizeTestReportingEnvVarsStub = sandbox.stub();
      validateBstackJsonStub = sandbox.stub();
      isJSONInvalidStub = sandbox.stub();
      setUsernameStub = sandbox.stub();
      setAccessKeyStub = sandbox.stub();
      setBuildNameStub = sandbox.stub();
      setCypressConfigFilenameStub = sandbox.stub();
      setCypressTestSuiteTypeStub = sandbox.stub();
      setUserSpecsStub = sandbox.stub();
      setTestEnvsStub = sandbox.stub();
      setSystemEnvsStub = sandbox.stub();
      getConfigPathStub = sandbox.stub();
      setupLocalTestingStub = sandbox.stub();
      getInitialDetailsStub = sandbox.stub();
      setUsageReportingFlagStub = sandbox.stub().returns(undefined);
      sendUsageReportStub = sandbox.stub().callsFake(function () {
        return "end";
      });
      getErrorCodeFromMsgStub = sandbox.stub().returns("random-error-code");
      capabilityValidatorStub = sandbox.stub();
      setLocalStub = sandbox.stub();
      setLocalIdentifierStub = sandbox.stub();
      setHeadedStub = sandbox.stub();
      setNoWrapStub = sandbox.stub();
      setOtherConfigsStub = sandbox.stub();
      deleteResultsStub = sandbox.stub();
      setDefaultsStub = sandbox.stub();
      setLocalModeStub = sandbox.stub();
      setLocalConfigFileStub = sandbox.stub();
      setBrowsersStub = sandbox.stub();
      setConfigStub = sandbox.stub();
      setCLIModeStub = sandbox.stub();
      setGeolocationStub = sandbox.stub();
      setSpecTimeoutStub = sandbox.stub().returns(undefined);
      setRecordCapsStub = sandbox.stub().returns(undefined);
      setNodeVersionStub = sandbox.stub();
      setBuildTagsStub = sandbox.stub();
      setNetworkLogsStub = sandbox.stub();
      setDebugModeStub = sandbox.stub();
      setTimezoneStub = sandbox.stub();
      setCypressNpmDependencyStub = sandbox.stub();
      processAutoImportDependenciesStub = sandbox.stub();
    });

    afterEach(() => {
      sandbox.restore();
      sinon.restore();
    });

    it("send error report", () => {
      let message = `random-error\n${Constants.validationMessages.NOT_VALID}`;
      let messageType = Constants.messageTypes.ERROR;
      let errorCode = "random-error-code";

      const runs = proxyquire('../../../../bin/commands/runs', {
        '../helpers/utils': {
          normalizeTestReportingEnvVars: normalizeTestReportingEnvVarsStub,
          validateBstackJson: validateBstackJsonStub,
          getErrorCodeFromMsg: getErrorCodeFromMsgStub,
          sendUsageReport: sendUsageReportStub,
          setUsageReportingFlag: setUsageReportingFlagStub,
          setUsername: setUsernameStub,
          setAccessKey: setAccessKeyStub,
          setBuildName: setBuildNameStub,
          setCypressConfigFilename: setCypressConfigFilenameStub,
          setCypressTestSuiteType: setCypressTestSuiteTypeStub,
          setUserSpecs: setUserSpecsStub,
          setTestEnvs: setTestEnvsStub,
          getConfigPath: getConfigPathStub,
          setLocal: setLocalStub,
          setLocalIdentifier: setLocalIdentifierStub,
          setHeaded: setHeadedStub,
          setNoWrap: setNoWrapStub,
          setOtherConfigs: setOtherConfigsStub,
          deleteResults: deleteResultsStub,
          setDefaults: setDefaultsStub,
          setupLocalTesting: setupLocalTestingStub,
          isJSONInvalid: isJSONInvalidStub,
          setLocalMode: setLocalModeStub,
          setLocalConfigFile: setLocalConfigFileStub,
          setSystemEnvs: setSystemEnvsStub,
          setBrowsers: setBrowsersStub,
          setConfig: setConfigStub,
          setCLIMode: setCLIModeStub,
          setGeolocation: setGeolocationStub,
          setSpecTimeout: setSpecTimeoutStub,
          setRecordCaps: setRecordCapsStub,
          setDebugMode: setDebugModeStub,
          setNodeVersion: setNodeVersionStub,
          setBuildTags: setBuildTagsStub,
          setNetworkLogs: setNetworkLogsStub,
          setTimezone: setTimezoneStub,
          setCypressNpmDependency: setCypressNpmDependencyStub,
          processAutoImportDependencies: processAutoImportDependenciesStub
        },
        '../helpers/capabilityHelper': {
          validate: capabilityValidatorStub
        },
        '../helpers/getInitialDetails': {
          getInitialDetails: getInitialDetailsStub,
        }
      });

      validateBstackJsonStub.returns(Promise.resolve(bsConfig));
      setupLocalTestingStub.returns(Promise.resolve("return nothing"));
      capabilityValidatorStub.returns(Promise.reject("random-error"));
      getInitialDetailsStub.returns(Promise.resolve({}))

      return runs(args, rawArgs)
        .then(function (_bsConfig) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          sinon.assert.calledOnce(setDebugModeStub);
          sinon.assert.calledOnce(getConfigPathStub);
          sinon.assert.calledOnce(getConfigPathStub);
          sinon.assert.calledOnce(deleteResultsStub);
          sinon.assert.calledOnce(validateBstackJsonStub);
          sinon.assert.calledOnce(setUsageReportingFlagStub);
          sinon.assert.calledOnce(setDefaultsStub);
          sinon.assert.calledOnce(setUsernameStub);
          sinon.assert.calledOnce(setAccessKeyStub);
          sinon.assert.calledOnce(getInitialDetailsStub);
          sinon.assert.calledOnce(setBuildNameStub);
          sinon.assert.calledOnce(setCypressConfigFilenameStub);
          sinon.assert.calledOnce(setCypressTestSuiteTypeStub);
          sinon.assert.calledOnce(setGeolocationStub);
          sinon.assert.calledOnce(setTimezoneStub);
          sinon.assert.calledOnce(setSpecTimeoutStub);
          sinon.assert.calledOnce(setUserSpecsStub);
          sinon.assert.calledOnce(setTestEnvsStub);
          sinon.assert.calledOnce(setBuildTagsStub);
          sinon.assert.calledOnce(setSystemEnvsStub);
          sinon.assert.calledOnce(setLocalStub);
          sinon.assert.calledOnce(setNetworkLogsStub);
          sinon.assert.calledOnce(setLocalModeStub);
          sinon.assert.calledOnce(setLocalIdentifierStub);
          sinon.assert.calledOnce(setLocalConfigFileStub);
          sinon.assert.calledOnce(setHeadedStub);
          sinon.assert.calledOnce(setNoWrapStub);
          sinon.assert.calledOnce(setCypressNpmDependencyStub);
          sinon.assert.calledOnce(setNodeVersionStub);
          sinon.assert.calledOnce(setConfigStub);
          sinon.assert.calledOnce(setCLIModeStub);
          sinon.assert.calledOnce(setOtherConfigsStub);
          sinon.assert.calledOnce(capabilityValidatorStub);
          sinon.assert.calledOnce(isJSONInvalidStub);
          sinon.assert.calledOnce(getErrorCodeFromMsgStub);
          sinon.assert.calledOnceWithExactly(
            sendUsageReportStub,
            bsConfig,
            args,
            message,
            messageType,
            errorCode,
            {},
            rawArgs
          );
        });
    });
  });

  describe("handle archive failed", () => {
    var sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
      getParallelsStub = sandbox.stub();
      setParallelsStub = sandbox.stub();
      warnSpecLimitStub = sandbox.stub();
      setUsernameStub = sandbox.stub();
      setAccessKeyStub = sandbox.stub();
      getConfigPathStub = sandbox.stub();
      setBuildNameStub = sandbox.stub();
      setCypressConfigFilenameStub = sandbox.stub();
      setCypressTestSuiteTypeStub = sandbox.stub();
      setUserSpecsStub = sandbox.stub();
      setTestEnvsStub = sandbox.stub();
      setSystemEnvsStub = sandbox.stub();
      validateBstackJsonStub = sandbox.stub();
      setUsageReportingFlagStub = sandbox.stub().returns(undefined);
      checkUploadedStub = sandbox.stub();
      packageInstallerStub = sandbox.stub();
      sendUsageReportStub = sandbox.stub().callsFake(function () {
        return "end";
      });
      capabilityValidatorStub = sandbox.stub();
      archiverStub = sandbox.stub();
      deleteZipStub = sandbox.stub();
      deletePackageArchieveStub = sandbox.stub();
      setLocalStub = sandbox.stub();
      setLocalModeStub = sandbox.stub();
      setupLocalTestingStub = sandbox.stub();
      setLocalIdentifierStub = sandbox.stub();
      setHeadedStub = sandbox.stub();
      setNoWrapStub = sandbox.stub();
      setOtherConfigsStub = sandbox.stub();
      deleteResultsStub = sandbox.stub();
      getNumberOfSpecFilesStub = sandbox.stub().returns([]);
      setDefaultsStub = sandbox.stub();
      setLocalConfigFileStub = sandbox.stub();
      setBrowsersStub = sandbox.stub();
      setConfigStub = sandbox.stub();
      setCLIModeStub = sandbox.stub();
      setGeolocationStub = sandbox.stub();
      getVideoConfigStub = sandbox.stub();
      getInitialDetailsStub = sandbox.stub();
      setSpecTimeoutStub = sandbox.stub().returns(undefined);
      setRecordCapsStub = sandbox.stub().returns(undefined);
      setNodeVersionStub = sandbox.stub();
      setBuildTagsStub = sandbox.stub();
      setNetworkLogsStub = sandbox.stub();
      setInteractiveCapabilityStub = sandbox.stub();
      setDebugModeStub = sandbox.stub();
      setTimezoneStub = sandbox.stub();
      setCypressNpmDependencyStub = sandbox.stub();
      packageSetupAndInstallerStub = sandbox.stub();
      processAutoImportDependenciesStub = sandbox.stub();
    });

    afterEach(() => {
      sandbox.restore();
      sinon.restore();
    });

    it("send error report", () => {
      let message = `random-error\n${Constants.userMessages.FAILED_TO_ZIP}`;
      let messageType = Constants.messageTypes.ERROR;
      let errorCode = "zip_creation_failed";

      const runs = proxyquire('../../../../bin/commands/runs', {
        '../helpers/utils': {
          normalizeTestReportingEnvVars: normalizeTestReportingEnvVarsStub,
          validateBstackJson: validateBstackJsonStub,
          sendUsageReport: sendUsageReportStub,
          getParallels: getParallelsStub,
          setParallels: setParallelsStub,
          warnSpecLimit: warnSpecLimitStub,
          setUsername: setUsernameStub,
          setAccessKey: setAccessKeyStub,
          setBuildName: setBuildNameStub,
          setCypressConfigFilename: setCypressConfigFilenameStub,
          setCypressTestSuiteType: setCypressTestSuiteTypeStub,
          setUserSpecs: setUserSpecsStub,
          setTestEnvs: setTestEnvsStub,
          setUsageReportingFlag: setUsageReportingFlagStub,
          getConfigPath: getConfigPathStub,
          setLocal: setLocalStub,
          setLocalMode: setLocalModeStub,
          setupLocalTesting: setupLocalTestingStub,
          setLocalIdentifier: setLocalIdentifierStub,
          setHeaded: setHeadedStub,
          setNoWrap: setNoWrapStub,
          setOtherConfigs: setOtherConfigsStub,
          deleteResults: deleteResultsStub,
          setDefaults: setDefaultsStub,
          getNumberOfSpecFiles: getNumberOfSpecFilesStub,
          setLocalConfigFile: setLocalConfigFileStub,
          setSystemEnvs: setSystemEnvsStub,
          setBrowsers: setBrowsersStub,
          setConfig: setConfigStub,
          setCLIMode: setCLIModeStub,
          setGeolocation: setGeolocationStub,
          getVideoConfig: getVideoConfigStub,
          setSpecTimeout: setSpecTimeoutStub,
          setRecordCaps: setRecordCapsStub,
          setDebugMode: setDebugModeStub,
          setNodeVersion: setNodeVersionStub,
          setBuildTags: setBuildTagsStub,
          setNetworkLogs: setNetworkLogsStub,
          setInteractiveCapability: setInteractiveCapabilityStub,
          setTimezone: setTimezoneStub,
          setCypressNpmDependency: setCypressNpmDependencyStub,
          processAutoImportDependencies: processAutoImportDependenciesStub
        },
        '../helpers/capabilityHelper': {
          validate: capabilityValidatorStub,
        },
        '../helpers/archiver': {
          archive: archiverStub,
        },
        '../helpers/fileHelpers': {
          deleteZip: deleteZipStub,
          deletePackageArchieve: deletePackageArchieveStub
        },
        '../helpers/checkUploaded': {
          checkUploadedMd5: checkUploadedStub,
        },
        '../helpers/packageInstaller': {
          packageWrapper: packageInstallerStub,
          packageSetupAndInstaller: packageSetupAndInstallerStub
        },
        '../helpers/getInitialDetails': {
          getInitialDetails: getInitialDetailsStub,
        }
      });

      validateBstackJsonStub.returns(Promise.resolve(bsConfig));
      setupLocalTestingStub.returns(Promise.resolve("nothing"));
      capabilityValidatorStub.returns(Promise.resolve(Constants.validationMessages.VALIDATED));
      checkUploadedStub.returns(Promise.resolve({ zipUrlPresent: false }));
      packageInstallerStub.returns(Promise.resolve({ packageArchieveCreated: false }));
      getInitialDetailsStub.returns(Promise.resolve({}));
      archiverStub.returns(Promise.reject("random-error"));
      packageSetupAndInstallerStub.returns(true)

      return runs(args, rawArgs)
        .then(function (_bsConfig) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          sinon.assert.calledOnce(setDebugModeStub);
          sinon.assert.calledOnce(getConfigPathStub);
          sinon.assert.calledOnce(getConfigPathStub);
          sinon.assert.calledOnce(deleteResultsStub);
          sinon.assert.calledOnce(validateBstackJsonStub);
          sinon.assert.calledOnce(setUsageReportingFlagStub);
          sinon.assert.calledOnce(setDefaultsStub);
          sinon.assert.calledOnce(setUsernameStub);
          sinon.assert.calledOnce(setAccessKeyStub);
          sinon.assert.calledOnce(getInitialDetailsStub);
          sinon.assert.calledOnce(setBuildNameStub);
          sinon.assert.calledOnce(setCypressConfigFilenameStub);
          sinon.assert.calledOnce(setCypressTestSuiteTypeStub);
          sinon.assert.calledOnce(setGeolocationStub);
          sinon.assert.calledOnce(setTimezoneStub);
          sinon.assert.calledOnce(setSpecTimeoutStub);
          sinon.assert.calledOnce(setUserSpecsStub);
          sinon.assert.calledOnce(setTestEnvsStub);
          sinon.assert.calledOnce(setBuildTagsStub);
          sinon.assert.calledOnce(setSystemEnvsStub);
          sinon.assert.calledOnce(setLocalStub);
          sinon.assert.calledOnce(setNetworkLogsStub);
          sinon.assert.calledOnce(setLocalModeStub);
          sinon.assert.calledOnce(setLocalIdentifierStub);
          sinon.assert.calledOnce(setLocalConfigFileStub);
          sinon.assert.calledOnce(setHeadedStub);
          sinon.assert.calledOnce(setNoWrapStub);
          sinon.assert.calledOnce(setCypressNpmDependencyStub);
          sinon.assert.calledOnce(setNodeVersionStub);
          sinon.assert.calledOnce(setConfigStub);
          sinon.assert.calledOnce(setCLIModeStub);
          sinon.assert.calledOnce(setOtherConfigsStub);
          sinon.assert.calledOnce(capabilityValidatorStub);
          sinon.assert.calledOnce(getNumberOfSpecFilesStub);
          sinon.assert.calledOnce(getVideoConfigStub);
          sinon.assert.calledOnce(getParallelsStub);
          sinon.assert.calledOnce(setParallelsStub);
          sinon.assert.calledOnce(setRecordCapsStub);
          sinon.assert.calledOnce(setInteractiveCapabilityStub);
          sinon.assert.calledOnce(warnSpecLimitStub);
          sinon.assert.calledOnce(packageInstallerStub);
          sinon.assert.calledOnce(archiverStub);
          sinon.assert.calledOnce(deleteZipStub);
          sinon.assert.calledOnce(deletePackageArchieveStub);
          sinon.assert.calledOnceWithExactly(
            sendUsageReportStub,
            bsConfig,
            args,
            message,
            messageType,
            errorCode,
            {},
            rawArgs
          );
        });
    });
  });

  describe("handle zipUpload failed", () => {
    var sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
      normalizeTestReportingEnvVarsStub = sandbox.stub();
      validateBstackJsonStub = sandbox.stub();
      getParallelsStub = sandbox.stub();
      setParallelsStub = sandbox.stub();
      warnSpecLimitStub = sandbox.stub();
      setUsernameStub = sandbox.stub();
      setAccessKeyStub = sandbox.stub();
      setBuildNameStub = sandbox.stub();
      setCypressConfigFilenameStub = sandbox.stub();
      setCypressTestSuiteTypeStub = sandbox.stub();
      setUserSpecsStub = sandbox.stub();
      setTestEnvsStub = sandbox.stub();
      setSystemEnvsStub = sandbox.stub();
      getConfigPathStub = sandbox.stub();
      setUsageReportingFlagStub = sandbox.stub().returns(undefined);
      checkUploadedStub = sandbox.stub();
      packageInstallerStub = sandbox.stub();
      sendUsageReportStub = sandbox.stub().callsFake(function () {
        return "end";
      });
      capabilityValidatorStub = sandbox.stub();
      archiverStub = sandbox.stub();
      zipUploadStub = sandbox.stub();
      deleteZipStub = sandbox.stub();
      deletePackageArchieveStub = sandbox.stub();
      setLocalStub = sandbox.stub();
      setLocalModeStub = sandbox.stub();
      setupLocalTestingStub = sandbox.stub();
      setLocalIdentifierStub = sandbox.stub();
      setHeadedStub = sandbox.stub();
      setNoWrapStub = sandbox.stub();
      setOtherConfigsStub = sandbox.stub();
      deleteResultsStub = sandbox.stub();
      getNumberOfSpecFilesStub = sandbox.stub().returns([]);
      setDefaultsStub = sandbox.stub();
      setLocalConfigFileStub = sandbox.stub();
      setConfigStub = sandbox.stub();
      setBrowsersStub = sandbox.stub();
      setCLIModeStub = sandbox.stub();
      fetchZipSizeStub = sandbox.stub();
      setGeolocationStub = sandbox.stub();
      getVideoConfigStub = sandbox.stub();
      setSpecTimeoutStub = sandbox.stub().returns(undefined);
      getInitialDetailsStub = sandbox.stub();
      setRecordCapsStub = sandbox.stub().returns(undefined);
      setNodeVersionStub = sandbox.stub();
      setBuildTagsStub = sandbox.stub();
      setNetworkLogsStub = sandbox.stub();
      setInteractiveCapabilityStub = sandbox.stub();
      setDebugModeStub = sandbox.stub();
      setTimezoneStub = sandbox.stub();
      setCypressNpmDependencyStub = sandbox.stub();
      packageSetupAndInstallerStub = sandbox.stub();
      fetchFolderSizeStub = sandbox.stub();
      processAutoImportDependenciesStub = sandbox.stub();
    });

    afterEach(() => {
      sandbox.restore();
      sinon.restore();
    });

    it("send error report", () => {
      let message = `random-error\n${Constants.userMessages.ZIP_UPLOAD_FAILED}`;
      let messageType = Constants.messageTypes.ERROR;
      let errorCode = "zip_upload_failed";

      const runs = proxyquire('../../../../bin/commands/runs', {
        '../helpers/utils': {
          normalizeTestReportingEnvVars: normalizeTestReportingEnvVarsStub,
          validateBstackJson: validateBstackJsonStub,
          sendUsageReport: sendUsageReportStub,
          getParallels: getParallelsStub,
          setParallels: setParallelsStub,
          warnSpecLimit: warnSpecLimitStub,
          setUsername: setUsernameStub,
          setAccessKey: setAccessKeyStub,
          setBuildName: setBuildNameStub,
          setCypressConfigFilename: setCypressConfigFilenameStub,
          setCypressTestSuiteType: setCypressTestSuiteTypeStub,
          setUserSpecs: setUserSpecsStub,
          setTestEnvs: setTestEnvsStub,
          setSystemEnvs: setSystemEnvsStub,
          setUsageReportingFlag: setUsageReportingFlagStub,
          getConfigPath: getConfigPathStub,
          setLocal: setLocalStub,
          setLocalMode: setLocalModeStub,
          setupLocalTesting: setupLocalTestingStub,
          setLocalIdentifier: setLocalIdentifierStub,
          setHeaded: setHeadedStub,
          setNoWrap: setNoWrapStub,
          setOtherConfigs: setOtherConfigsStub,
          deleteResults: deleteResultsStub,
          getNumberOfSpecFiles: getNumberOfSpecFilesStub,
          setDefaults: setDefaultsStub,
          setLocalConfigFile: setLocalConfigFileStub,
          setBrowsers: setBrowsersStub,
          setConfig: setConfigStub,
          setCLIMode: setCLIModeStub,
          fetchZipSize: fetchZipSizeStub,
          setGeolocation: setGeolocationStub,
          getVideoConfig: getVideoConfigStub,
          setSpecTimeout: setSpecTimeoutStub,
          setRecordCaps: setRecordCapsStub,
          setDebugMode: setDebugModeStub,
          setNodeVersion: setNodeVersionStub,
          setBuildTags: setBuildTagsStub,
          setNetworkLogs: setNetworkLogsStub,
          setInteractiveCapability: setInteractiveCapabilityStub,
          setTimezone: setTimezoneStub,
          setCypressNpmDependency: setCypressNpmDependencyStub,
          fetchFolderSize: fetchFolderSizeStub,
          processAutoImportDependencies: processAutoImportDependenciesStub
        },
        '../helpers/capabilityHelper': {
          validate: capabilityValidatorStub,
        },
        '../helpers/archiver': {
          archive: archiverStub,
        },
        '../helpers/fileHelpers': {
          deleteZip: deleteZipStub,
          deletePackageArchieve: deletePackageArchieveStub
        },
        '../helpers/zipUpload': {
          zipUpload: zipUploadStub,
        },
        '../helpers/checkUploaded': {
          checkUploadedMd5: checkUploadedStub,
        },
        '../helpers/packageInstaller': {
          packageWrapper: packageInstallerStub,
          packageSetupAndInstaller: packageSetupAndInstallerStub
        },
        '../helpers/getInitialDetails': {
          getInitialDetails: getInitialDetailsStub,
        },
      });

      validateBstackJsonStub.returns(Promise.resolve(bsConfig));
      capabilityValidatorStub.returns(Promise.resolve(Constants.validationMessages.VALIDATED));
      setupLocalTestingStub.returns(Promise.resolve("nothing"));
      checkUploadedStub.returns(Promise.resolve({ zipUrlPresent: false }));
      packageInstallerStub.returns(Promise.resolve({ packageArchieveCreated: false }));
      archiverStub.returns(Promise.resolve("Zipping completed"));
      zipUploadStub.returns(Promise.reject("random-error"));
      fetchZipSizeStub.returns(123);
      getInitialDetailsStub.returns({});
      packageSetupAndInstallerStub.returns(true)

      return runs(args, rawArgs)
        .then(function (_bsConfig) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          sinon.assert.calledOnce(setDebugModeStub);
          sinon.assert.calledOnce(getConfigPathStub);
          sinon.assert.calledOnce(getConfigPathStub);
          sinon.assert.calledOnce(deleteResultsStub);
          sinon.assert.calledOnce(validateBstackJsonStub);
          sinon.assert.calledOnce(setUsageReportingFlagStub);
          sinon.assert.calledOnce(setDefaultsStub);
          sinon.assert.calledOnce(setUsernameStub);
          sinon.assert.calledOnce(setAccessKeyStub);
          sinon.assert.calledOnce(getInitialDetailsStub);
          sinon.assert.calledOnce(setBuildNameStub);
          sinon.assert.calledOnce(setCypressConfigFilenameStub);
          sinon.assert.calledOnce(setCypressTestSuiteTypeStub);
          sinon.assert.calledOnce(setGeolocationStub);
          sinon.assert.calledOnce(setTimezoneStub);
          sinon.assert.calledOnce(setSpecTimeoutStub);
          sinon.assert.calledOnce(setUserSpecsStub);
          sinon.assert.calledOnce(setTestEnvsStub);
          sinon.assert.calledOnce(setBuildTagsStub);
          sinon.assert.calledOnce(setSystemEnvsStub);
          sinon.assert.calledOnce(setLocalStub);
          sinon.assert.calledOnce(setNetworkLogsStub);
          sinon.assert.calledOnce(setLocalModeStub);
          sinon.assert.calledOnce(setLocalIdentifierStub);
          sinon.assert.calledOnce(setLocalConfigFileStub);
          sinon.assert.calledOnce(setHeadedStub);
          sinon.assert.calledOnce(setNoWrapStub);
          sinon.assert.calledOnce(setCypressNpmDependencyStub);
          sinon.assert.calledOnce(setNodeVersionStub);
          sinon.assert.calledOnce(setConfigStub);
          sinon.assert.calledOnce(setCLIModeStub);
          sinon.assert.calledOnce(setOtherConfigsStub);
          sinon.assert.calledOnce(capabilityValidatorStub);
          sinon.assert.calledOnce(getNumberOfSpecFilesStub);
          sinon.assert.calledOnce(getVideoConfigStub);
          sinon.assert.calledOnce(getParallelsStub);
          sinon.assert.calledOnce(setParallelsStub);
          sinon.assert.calledOnce(setRecordCapsStub);
          sinon.assert.calledOnce(setInteractiveCapabilityStub);
          sinon.assert.calledOnce(warnSpecLimitStub);
          sinon.assert.calledOnce(packageInstallerStub);
          sinon.assert.calledOnce(archiverStub);
          sinon.assert.calledTwice(fetchZipSizeStub);
          sinon.assert.calledOnce(fetchFolderSizeStub);
          sinon.assert.calledOnce(zipUploadStub);
          sinon.assert.calledOnce(deleteZipStub);
          sinon.assert.calledOnce(deletePackageArchieveStub);
          sinon.assert.calledOnceWithExactly(
            sendUsageReportStub,
            bsConfig,
            args,
            message,
            messageType,
            errorCode,
            {},
            rawArgs
          );
        })
        .finally(function () {
          sinon.assert.calledOnce(deleteZipStub);
        });
    });
  });

  describe("handle createBuild failed", () => {
    var sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
      normalizeTestReportingEnvVarsStub = sandbox.stub();
      validateBstackJsonStub = sandbox.stub();
      getParallelsStub = sandbox.stub();
      setParallelsStub = sandbox.stub();
      warnSpecLimitStub = sandbox.stub();
      setUsernameStub = sandbox.stub();
      setAccessKeyStub = sandbox.stub();
      setBuildNameStub = sandbox.stub();
      setCypressConfigFilenameStub = sandbox.stub();
      setCypressTestSuiteTypeStub = sandbox.stub();
      setUserSpecsStub = sandbox.stub();
      setTestEnvsStub = sandbox.stub();
      setSystemEnvsStub = sandbox.stub();
      getConfigPathStub = sandbox.stub();
      setUsageReportingFlagStub = sandbox.stub().returns(undefined);
      checkUploadedStub = sandbox.stub();
      packageInstallerStub = sandbox.stub();
      sendUsageReportStub = sandbox.stub().callsFake(function () {
        return "end";
      });
      capabilityValidatorStub = sandbox.stub();
      archiverStub = sandbox.stub();
      zipUploadStub = sandbox.stub();
      createBuildStub = sandbox.stub();
      deleteZipStub = sandbox.stub();
      deletePackageArchieveStub = sandbox.stub();
      setLocalStub = sandbox.stub();
      setLocalModeStub = sandbox.stub();
      setupLocalTestingStub = sandbox.stub();
      setLocalIdentifierStub = sandbox.stub();
      setHeadedStub = sandbox.stub();
      setNoWrapStub = sandbox.stub();
      setOtherConfigsStub = sandbox.stub();
      deleteResultsStub = sandbox.stub();
      getNumberOfSpecFilesStub = sandbox.stub().returns([]);
      setDefaultsStub = sandbox.stub();
      stopLocalBinaryStub = sandbox.stub();
      setLocalConfigFileStub = sandbox.stub();
      setConfigStub = sandbox.stub();
      setEnforceSettingsConfigStub = sandbox.stub();
      isUndefinedOrFalseStub = sandbox.stub();
      setBrowsersStub = sandbox.stub();
      setCLIModeStub = sandbox.stub();
      fetchZipSizeStub = sandbox.stub();
      setGeolocationStub = sandbox.stub();
      getVideoConfigStub = sandbox.stub();
      setSpecTimeoutStub = sandbox.stub().returns(undefined);
      getInitialDetailsStub = sandbox.stub();
      setRecordCapsStub = sandbox.stub().returns(undefined);
      setNodeVersionStub = sandbox.stub();
      setBuildTagsStub = sandbox.stub();
      setNetworkLogsStub = sandbox.stub();
      setInteractiveCapabilityStub = sandbox.stub();
      setDebugModeStub = sandbox.stub();
      setTimezoneStub = sandbox.stub();
      setCypressNpmDependencyStub = sandbox.stub();
      packageSetupAndInstallerStub = sandbox.stub();
      fetchFolderSizeStub = sandbox.stub();
      processAutoImportDependenciesStub = sandbox.stub();
    });

    afterEach(() => {
      sandbox.restore();
      sinon.restore();
    });

    it("send error report", () => {
      let message = `random-error`;
      let messageType = Constants.messageTypes.ERROR;
      let errorCode = "build_failed";

      const runs = proxyquire('../../../../bin/commands/runs', {
        '../helpers/utils': {
          normalizeTestReportingEnvVars: normalizeTestReportingEnvVarsStub,
          validateBstackJson: validateBstackJsonStub,
          sendUsageReport: sendUsageReportStub,
          getParallels: getParallelsStub,
          setParallels: setParallelsStub,
          warnSpecLimit: warnSpecLimitStub,
          setUsername: setUsernameStub,
          setAccessKey: setAccessKeyStub,
          setBuildName: setBuildNameStub,
          setCypressConfigFilename: setCypressConfigFilenameStub,
          setCypressTestSuiteType: setCypressTestSuiteTypeStub,
          setUserSpecs: setUserSpecsStub,
          setTestEnvs: setTestEnvsStub,
          setSystemEnvs: setSystemEnvsStub,
          setUsageReportingFlag: setUsageReportingFlagStub,
          getConfigPath: getConfigPathStub,
          setLocal: setLocalStub,
          setLocalMode: setLocalModeStub,
          setupLocalTesting: setupLocalTestingStub,
          setLocalIdentifier: setLocalIdentifierStub,
          setHeaded: setHeadedStub,
          setNoWrap: setNoWrapStub,
          setOtherConfigs: setOtherConfigsStub,
          deleteResults: deleteResultsStub,
          getNumberOfSpecFiles: getNumberOfSpecFilesStub,
          setDefaults: setDefaultsStub,
          stopLocalBinary: stopLocalBinaryStub,
          setLocalConfigFile: setLocalConfigFileStub,
          setBrowsers: setBrowsersStub,
          setConfig: setConfigStub,
          setEnforceSettingsConfig: setEnforceSettingsConfigStub,
          isUndefinedOrFalse: isUndefinedOrFalseStub,
          setCLIMode: setCLIModeStub,
          fetchZipSize: fetchZipSizeStub,
          setGeolocation: setGeolocationStub,
          getVideoConfig: getVideoConfigStub,
          setSpecTimeout: setSpecTimeoutStub,
          setRecordCaps: setRecordCapsStub,
          setDebugMode: setDebugModeStub,
          setNodeVersion: setNodeVersionStub,
          setBuildTags: setBuildTagsStub,
          setNetworkLogs: setNetworkLogsStub,
          setInteractiveCapability: setInteractiveCapabilityStub,
          setTimezone: setTimezoneStub,
          setCypressNpmDependency: setCypressNpmDependencyStub,
          fetchFolderSize: fetchFolderSizeStub,
          processAutoImportDependencies: processAutoImportDependenciesStub
        },
        '../helpers/capabilityHelper': {
          validate: capabilityValidatorStub,
        },
        '../helpers/archiver': {
          archive: archiverStub,
        },
        '../helpers/fileHelpers': {
          deleteZip: deleteZipStub,
          deletePackageArchieve: deletePackageArchieveStub
        },
        '../helpers/zipUpload': {
          zipUpload: zipUploadStub,
        },
        '../helpers/build': {
          createBuild: createBuildStub,
        },
        '../helpers/checkUploaded': {
          checkUploadedMd5: checkUploadedStub,
        },
        '../helpers/packageInstaller': {
          packageWrapper: packageInstallerStub,
          packageSetupAndInstaller: packageSetupAndInstallerStub
        },
        '../helpers/getInitialDetails': {
          getInitialDetails: getInitialDetailsStub,
        }
      });

      validateBstackJsonStub.returns(Promise.resolve(bsConfig));
      setupLocalTestingStub.returns(Promise.resolve("nothing"));
      capabilityValidatorStub.returns(
        Promise.resolve(Constants.validationMessages.VALIDATED)
      );
      archiverStub.returns(Promise.resolve("Zipping completed"));
      checkUploadedStub.returns(Promise.resolve({ zipUrlPresent: false }));
      packageInstallerStub.returns(Promise.resolve({ packageArchieveCreated: false }));
      zipUploadStub.returns(Promise.resolve("zip uploaded"));
      stopLocalBinaryStub.returns(Promise.resolve("nothing"));
      createBuildStub.returns(Promise.reject("random-error"));
      fetchZipSizeStub.returns(123);
      getInitialDetailsStub.returns(Promise.resolve({}));
      fetchFolderSizeStub.returns(123);
      packageSetupAndInstallerStub.returns(true)

      return runs(args, rawArgs)
        .then(function (_bsConfig) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          sinon.assert.calledOnce(setDebugModeStub);
          sinon.assert.calledOnce(getConfigPathStub);
          sinon.assert.calledOnce(getConfigPathStub);
          sinon.assert.calledOnce(deleteResultsStub);
          sinon.assert.calledOnce(validateBstackJsonStub);
          sinon.assert.calledOnce(setUsageReportingFlagStub);
          sinon.assert.calledOnce(setDefaultsStub);
          sinon.assert.calledOnce(setUsernameStub);
          sinon.assert.calledOnce(setAccessKeyStub);
          sinon.assert.calledOnce(getInitialDetailsStub);
          sinon.assert.calledOnce(setBuildNameStub);
          sinon.assert.calledOnce(setCypressConfigFilenameStub);
          sinon.assert.calledOnce(setCypressTestSuiteTypeStub);
          sinon.assert.calledOnce(setGeolocationStub);
          sinon.assert.calledOnce(setTimezoneStub);
          sinon.assert.calledOnce(setSpecTimeoutStub);
          sinon.assert.calledOnce(setUserSpecsStub);
          sinon.assert.calledOnce(setTestEnvsStub);
          sinon.assert.calledOnce(setBuildTagsStub);
          sinon.assert.calledOnce(setSystemEnvsStub);
          sinon.assert.calledOnce(setLocalStub);
          sinon.assert.calledOnce(setNetworkLogsStub);
          sinon.assert.calledOnce(setLocalModeStub);
          sinon.assert.calledOnce(setLocalIdentifierStub);
          sinon.assert.calledOnce(setLocalConfigFileStub);
          sinon.assert.calledOnce(setHeadedStub);
          sinon.assert.calledOnce(setNoWrapStub);
          sinon.assert.calledOnce(setCypressNpmDependencyStub);
          sinon.assert.calledOnce(setNodeVersionStub);
          sinon.assert.calledOnce(setConfigStub);
          sinon.assert.calledOnce(setCLIModeStub);
          sinon.assert.calledOnce(setOtherConfigsStub);
          sinon.assert.calledOnce(capabilityValidatorStub);
          sinon.assert.calledOnce(getNumberOfSpecFilesStub);
          sinon.assert.calledOnce(getVideoConfigStub);
          sinon.assert.calledOnce(getParallelsStub);
          sinon.assert.calledOnce(setParallelsStub);
          sinon.assert.calledOnce(setRecordCapsStub);
          sinon.assert.calledOnce(setInteractiveCapabilityStub);
          sinon.assert.calledOnce(warnSpecLimitStub);
          sinon.assert.calledOnce(packageInstallerStub);
          sinon.assert.calledOnce(archiverStub);
          sinon.assert.calledTwice(fetchZipSizeStub);
          sinon.assert.calledOnce(fetchFolderSizeStub);
          sinon.assert.calledOnce(zipUploadStub);
          sinon.assert.calledOnce(isUndefinedOrFalseStub);
          sinon.assert.calledOnce(createBuildStub);
          sinon.assert.calledOnce(stopLocalBinaryStub);
          sinon.assert.calledOnceWithExactly(
            sendUsageReportStub,
            bsConfig,
            args,
            message,
            messageType,
            errorCode,
            {},
            rawArgs
          );
        });
    });
    it("send error report with enforce_settings", () => {
      let message = `random-error`;
      let messageType = Constants.messageTypes.ERROR;
      let errorCode = "build_failed";

      const runs = proxyquire('../../../../bin/commands/runs', {
        '../helpers/utils': {
          normalizeTestReportingEnvVars: normalizeTestReportingEnvVarsStub,
          validateBstackJson: validateBstackJsonStub,
          sendUsageReport: sendUsageReportStub,
          getParallels: getParallelsStub,
          setParallels: setParallelsStub,
          warnSpecLimit: warnSpecLimitStub,
          setUsername: setUsernameStub,
          setAccessKey: setAccessKeyStub,
          setBuildName: setBuildNameStub,
          setCypressConfigFilename: setCypressConfigFilenameStub,
          setCypressTestSuiteType: setCypressTestSuiteTypeStub,
          setUserSpecs: setUserSpecsStub,
          setTestEnvs: setTestEnvsStub,
          setSystemEnvs: setSystemEnvsStub,
          setUsageReportingFlag: setUsageReportingFlagStub,
          getConfigPath: getConfigPathStub,
          setLocal: setLocalStub,
          setLocalMode: setLocalModeStub,
          setupLocalTesting: setupLocalTestingStub,
          setLocalIdentifier: setLocalIdentifierStub,
          setHeaded: setHeadedStub,
          setNoWrap: setNoWrapStub,
          setOtherConfigs: setOtherConfigsStub,
          deleteResults: deleteResultsStub,
          getNumberOfSpecFiles: getNumberOfSpecFilesStub,
          setDefaults: setDefaultsStub,
          stopLocalBinary: stopLocalBinaryStub,
          setLocalConfigFile: setLocalConfigFileStub,
          setBrowsers: setBrowsersStub,
          setConfig: setConfigStub,
          setEnforceSettingsConfig: setEnforceSettingsConfigStub,
          isUndefinedOrFalse: isUndefinedOrFalseStub,
          setCLIMode: setCLIModeStub,
          fetchZipSize: fetchZipSizeStub,
          setGeolocation: setGeolocationStub,
          getVideoConfig: getVideoConfigStub,
          setSpecTimeout: setSpecTimeoutStub,
          setRecordCaps: setRecordCapsStub,
          setDebugMode: setDebugModeStub,
          setNodeVersion: setNodeVersionStub,
          setBuildTags: setBuildTagsStub,
          setNetworkLogs: setNetworkLogsStub,
          setInteractiveCapability: setInteractiveCapabilityStub,
          setTimezone: setTimezoneStub,
          setCypressNpmDependency: setCypressNpmDependencyStub,
          fetchFolderSize: fetchFolderSizeStub,
          processAutoImportDependencies: processAutoImportDependenciesStub
        },
        '../helpers/capabilityHelper': {
          validate: capabilityValidatorStub,
        },
        '../helpers/archiver': {
          archive: archiverStub,
        },
        '../helpers/fileHelpers': {
          deleteZip: deleteZipStub,
          deletePackageArchieve: deletePackageArchieveStub
        },
        '../helpers/zipUpload': {
          zipUpload: zipUploadStub,
        },
        '../helpers/build': {
          createBuild: createBuildStub,
        },
        '../helpers/checkUploaded': {
          checkUploadedMd5: checkUploadedStub,
        },
        '../helpers/packageInstaller': {
          packageWrapper: packageInstallerStub,
          packageSetupAndInstaller: packageSetupAndInstallerStub
        },
        '../helpers/getInitialDetails': {
          getInitialDetails: getInitialDetailsStub,
        }
      });

      validateBstackJsonStub.returns(Promise.resolve(bsConfigWithEnforceSettings));
      setupLocalTestingStub.returns(Promise.resolve("nothing"));
      capabilityValidatorStub.returns(
        Promise.resolve(Constants.validationMessages.VALIDATED)
      );
      archiverStub.returns(Promise.resolve("Zipping completed"));
      checkUploadedStub.returns(Promise.resolve({ zipUrlPresent: false }));
      packageInstallerStub.returns(Promise.resolve({ packageArchieveCreated: false }));
      zipUploadStub.returns(Promise.resolve("zip uploaded"));
      stopLocalBinaryStub.returns(Promise.resolve("nothing"));
      createBuildStub.returns(Promise.reject("random-error"));
      fetchZipSizeStub.returns(123);
      getInitialDetailsStub.returns(Promise.resolve({}));
      fetchFolderSizeStub.returns(123);
      packageSetupAndInstallerStub.returns(true)
      isUndefinedOrFalseStub.returns(false);

      return runs(args, rawArgs)
        .then(function (_bsConfig) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          sinon.assert.calledOnce(setDebugModeStub);
          sinon.assert.calledOnce(getConfigPathStub);
          sinon.assert.calledOnce(getConfigPathStub);
          sinon.assert.calledOnce(deleteResultsStub);
          sinon.assert.calledOnce(validateBstackJsonStub);
          sinon.assert.calledOnce(setUsageReportingFlagStub);
          sinon.assert.calledOnce(setDefaultsStub);
          sinon.assert.calledOnce(setUsernameStub);
          sinon.assert.calledOnce(setAccessKeyStub);
          sinon.assert.calledOnce(getInitialDetailsStub);
          sinon.assert.calledOnce(setBuildNameStub);
          sinon.assert.calledOnce(setCypressConfigFilenameStub);
          sinon.assert.calledOnce(setCypressTestSuiteTypeStub);
          sinon.assert.calledOnce(setGeolocationStub);
          sinon.assert.calledOnce(setTimezoneStub);
          sinon.assert.calledOnce(setSpecTimeoutStub);
          sinon.assert.calledOnce(setUserSpecsStub);
          sinon.assert.calledOnce(setTestEnvsStub);
          sinon.assert.calledOnce(setBuildTagsStub);
          sinon.assert.calledOnce(setSystemEnvsStub);
          sinon.assert.calledOnce(setLocalStub);
          sinon.assert.calledOnce(setNetworkLogsStub);
          sinon.assert.calledOnce(setLocalModeStub);
          sinon.assert.calledOnce(setLocalIdentifierStub);
          sinon.assert.calledOnce(setLocalConfigFileStub);
          sinon.assert.calledOnce(setHeadedStub);
          sinon.assert.calledOnce(setNoWrapStub);
          sinon.assert.calledOnce(setCypressNpmDependencyStub);
          sinon.assert.calledOnce(setNodeVersionStub);
          sinon.assert.calledOnce(setConfigStub);
          sinon.assert.calledOnce(setCLIModeStub);
          sinon.assert.calledOnce(setOtherConfigsStub);
          sinon.assert.calledOnce(capabilityValidatorStub);
          sinon.assert.calledOnce(getNumberOfSpecFilesStub);
          sinon.assert.calledOnce(getVideoConfigStub);
          sinon.assert.calledOnce(getParallelsStub);
          sinon.assert.calledOnce(setParallelsStub);
          sinon.assert.calledOnce(setRecordCapsStub);
          sinon.assert.calledOnce(setInteractiveCapabilityStub);
          sinon.assert.calledOnce(warnSpecLimitStub);
          sinon.assert.calledOnce(packageInstallerStub);
          sinon.assert.calledOnce(archiverStub);
          sinon.assert.calledTwice(fetchZipSizeStub);
          sinon.assert.calledOnce(fetchFolderSizeStub);
          sinon.assert.calledOnce(zipUploadStub);
          sinon.assert.calledOnce(isUndefinedOrFalseStub);
          sinon.assert.calledOnce(setEnforceSettingsConfigStub);
          sinon.assert.calledOnce(createBuildStub);
          sinon.assert.calledOnce(stopLocalBinaryStub);
          sinon.assert.calledOnceWithExactly(
            sendUsageReportStub,
            bsConfig,
            args,
            message,
            messageType,
            errorCode,
            {},
            rawArgs
          );
        });
    });
  });


  describe("handle createBuild success", () => {
    var sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
      normalizeTestReportingEnvVarsStub = sandbox.stub();
      validateBstackJsonStub = sandbox.stub();
      getParallelsStub = sandbox.stub();
      setParallelsStub = sandbox.stub();
      warnSpecLimitStub = sandbox.stub()
      setUsernameStub = sandbox.stub();
      setAccessKeyStub = sandbox.stub();
      setBuildNameStub = sandbox.stub();
      generateUniqueHashStub =  sandbox.stub().returns('random_hash');
      setCypressConfigFilenameStub = sandbox.stub();
      setCypressTestSuiteTypeStub = sandbox.stub();
      setUserSpecsStub = sandbox.stub();
      setTestEnvsStub = sandbox.stub();
      setSystemEnvsStub = sandbox.stub();
      checkErrorStub = sandbox.stub();
      getConfigPathStub = sandbox.stub();
      setUsageReportingFlagStub = sandbox.stub().returns(undefined);
      checkUploadedStub = sandbox.stub();
      packageInstallerStub = sandbox.stub();
      sendUsageReportStub = sandbox.stub().callsFake(function () {
        return "end";
      });
      dashboardUrl = "dashboard-url";
      packageDirName = "package-dir";
      packageFileName = "package-file";
      fileName = "file-name";
      capabilityValidatorStub = sandbox.stub();
      archiverStub = sandbox.stub();
      zipUploadStub = sandbox.stub();
      createBuildStub = sandbox.stub();
      deleteZipStub = sandbox.stub();
      deletePackageArchieveStub = sandbox.stub();
      exportResultsStub = sandbox.stub();
      deleteResultsStub = sandbox.stub();
      setDefaultsStub = sandbox.stub();
      isUndefinedStub = sandbox.stub();
      isUndefinedOrFalseStub = sandbox.stub();
      setLocalStub = sandbox.stub();
      setLocalModeStub = sandbox.stub();
      setupLocalTestingStub = sandbox.stub();
      setLocalIdentifierStub = sandbox.stub();
      setHeadedStub = sandbox.stub();
      setNoWrapStub = sandbox.stub();
      setOtherConfigsStub = sandbox.stub();
      getNumberOfSpecFilesStub = sandbox.stub().returns([]);
      setLocalConfigFileStub = sandbox.stub();
      getTimeComponentsStub = sandbox.stub().returns({});
      initTimeComponentsStub = sandbox.stub();
      instrumentEventTimeStub = sandbox.stub();
      markBlockStartStub = sandbox.stub();
      markBlockEndStub = sandbox.stub();
      setConfigStub = sandbox.stub();
      setEnforceSettingsConfigStub = sandbox.stub();
      setBrowsersStub = sandbox.stub();
      stopLocalBinaryStub = sandbox.stub();
      nonEmptyArrayStub = sandbox.stub();
      setCLIModeStub = sandbox.stub();
      setProcessHooksStub = sandbox.stub();
      fetchZipSizeStub = sandbox.stub();
      setGeolocationStub = sandbox.stub();
      getVideoConfigStub = sandbox.stub();
      setSpecTimeoutStub = sandbox.stub().returns(undefined);
      getInitialDetailsStub = sandbox.stub();
      setRecordCapsStub = sandbox.stub().returns(undefined);
      setNodeVersionStub = sandbox.stub();
      setBuildTagsStub = sandbox.stub();
      setNetworkLogsStub = sandbox.stub();
      setInteractiveCapabilityStub = sandbox.stub();
      setDebugModeStub = sandbox.stub();
      setTimezoneStub = sandbox.stub();
      setCypressNpmDependencyStub = sandbox.stub();
      packageSetupAndInstallerStub = sandbox.stub();
      fetchFolderSizeStub = sandbox.stub();
      processAutoImportDependenciesStub = sandbox.stub();
    });

    afterEach(() => {
      sandbox.restore();
      sinon.restore();
    });

    it("send error report", () => {
      let messageType = Constants.messageTypes.SUCCESS;
      let errorCode = null;
      let message = `Success! ${Constants.userMessages.BUILD_CREATED} with build id: random_build_id`;
      let dashboardLink = `${Constants.userMessages.VISIT_DASHBOARD} ${dashboardUrl}`;
      let data = { user_id: 1234, parallels: 10, time_components: {}, unique_id: 'random_hash', package_error: 'test', checkmd5_error: 'test', build_id: 'random_build_id', test_zip_size: 123, npm_zip_size: 123, node_modules_size: 123, test_suite_zip_upload: 1, package_zip_upload: 1, is_package_diff: false}

      const runs = proxyquire('../../../../bin/commands/runs', {
        '../helpers/utils': {
          normalizeTestReportingEnvVars: normalizeTestReportingEnvVarsStub,
          validateBstackJson: validateBstackJsonStub,
          sendUsageReport: sendUsageReportStub,
          setUsername: setUsernameStub,
          setAccessKey: setAccessKeyStub,
          setBuildName: setBuildNameStub,
          setCypressConfigFilename: setCypressConfigFilenameStub,
          setCypressTestSuiteType: setCypressTestSuiteTypeStub,
          setUserSpecs: setUserSpecsStub,
          setTestEnvs: setTestEnvsStub,
          setSystemEnvs: setSystemEnvsStub,
          setUsageReportingFlag: setUsageReportingFlagStub,
          getParallels: getParallelsStub,
          setParallels: setParallelsStub,
          warnSpecLimit: warnSpecLimitStub,
          getConfigPath: getConfigPathStub,
          setLocal: setLocalStub,
          setLocalMode: setLocalModeStub,
          setupLocalTesting: setupLocalTestingStub,
          setLocalIdentifier: setLocalIdentifierStub,
          setHeaded: setHeadedStub,
          setNoWrap: setNoWrapStub,
          setOtherConfigs: setOtherConfigsStub,
          generateUniqueHash: generateUniqueHashStub,
          exportResults: exportResultsStub,
          deleteResults: deleteResultsStub,
          setDefaults: setDefaultsStub,
          isUndefined: isUndefinedStub,
          getNumberOfSpecFiles: getNumberOfSpecFilesStub,
          setLocalConfigFile: setLocalConfigFileStub,
          setBrowsers: setBrowsersStub,
          setConfig: setConfigStub,
          setEnforceSettingsConfig: setEnforceSettingsConfigStub,
          isUndefinedOrFalse: isUndefinedOrFalseStub,
          stopLocalBinary: stopLocalBinaryStub,
          nonEmptyArray: nonEmptyArrayStub,
          checkError: checkErrorStub,
          setCLIMode: setCLIModeStub,
          setProcessHooks: setProcessHooksStub,
          fetchZipSize: fetchZipSizeStub,
          setGeolocation: setGeolocationStub,
          getVideoConfig: getVideoConfigStub,
          setSpecTimeout: setSpecTimeoutStub,
          setRecordCaps: setRecordCapsStub,
          setDebugMode: setDebugModeStub,
          setNodeVersion: setNodeVersionStub,
          setBuildTags: setBuildTagsStub,
          setNetworkLogs: setNetworkLogsStub,
          setInteractiveCapability: setInteractiveCapabilityStub,
          setTimezone: setTimezoneStub,
          setCypressNpmDependency: setCypressNpmDependencyStub,
          fetchFolderSize: fetchFolderSizeStub,
          processAutoImportDependencies: processAutoImportDependenciesStub
        },
        '../helpers/capabilityHelper': {
          validate: capabilityValidatorStub,
        },
        '../helpers/archiver': {
          archive: archiverStub,
        },
        '../helpers/fileHelpers': {
          deleteZip: deleteZipStub,
          deletePackageArchieve: deletePackageArchieveStub
        },
        '../helpers/zipUpload': {
          zipUpload: zipUploadStub,
        },
        '../helpers/build': {
          createBuild: createBuildStub,
        },
        '../helpers/config': {
          dashboardUrl: dashboardUrl,
          packageDirName: packageDirName,
          packageFileName: packageFileName,
          fileName: fileName,
        },
        '../helpers/checkUploaded': {
          checkUploadedMd5: checkUploadedStub,
        },
        '../helpers/packageInstaller': {
          packageWrapper: packageInstallerStub,
          packageSetupAndInstaller: packageSetupAndInstallerStub
        },
        '../helpers/timeComponents': {
          initTimeComponents: initTimeComponentsStub,
          instrumentEventTime: instrumentEventTimeStub,
          getTimeComponents: getTimeComponentsStub,
          markBlockStart: markBlockStartStub,
          markBlockEnd: markBlockEndStub,
        },
        '../helpers/getInitialDetails': {
          getInitialDetails: getInitialDetailsStub,
        }
      });

      validateBstackJsonStub.returns(Promise.resolve(bsConfig));
      setupLocalTestingStub.returns(Promise.resolve("nothing"));
      capabilityValidatorStub.returns(
        Promise.resolve(Constants.validationMessages.VALIDATED)
      );
      archiverStub.returns(Promise.resolve("Zipping completed"));
      checkUploadedStub.returns(Promise.resolve({ zipUrlPresent: false }));
      packageInstallerStub.returns(Promise.resolve({ packageArchieveCreated: false }));
      zipUploadStub.returns(Promise.resolve("zip uploaded"));
      stopLocalBinaryStub.returns(Promise.resolve("nothing"));
      nonEmptyArrayStub.returns(false);
      checkErrorStub.returns('test');
      getParallelsStub.returns(10);
      createBuildStub.returns(Promise.resolve({ message: 'Success', build_id: 'random_build_id', dashboard_url: dashboardUrl, user_id: 1234 }));
      fetchZipSizeStub.returns(123);
      getInitialDetailsStub.returns(Promise.resolve({user_id: 1234}));
      fetchFolderSizeStub.returns(123);
      packageSetupAndInstallerStub.returns(true)

      return runs(args, rawArgs)
        .then(function (_bsConfig) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          sinon.assert.calledOnce(setDebugModeStub);
          sinon.assert.calledOnce(getConfigPathStub);
          sinon.assert.calledOnce(getConfigPathStub);
          sinon.assert.calledOnce(deleteResultsStub);
          sinon.assert.calledOnce(validateBstackJsonStub);
          sinon.assert.calledOnce(setUsageReportingFlagStub);
          sinon.assert.calledOnce(setDefaultsStub);
          sinon.assert.calledOnce(setUsernameStub);
          sinon.assert.calledOnce(setAccessKeyStub);
          sinon.assert.calledOnce(getInitialDetailsStub);
          sinon.assert.calledOnce(setBuildNameStub);
          sinon.assert.calledOnce(setCypressConfigFilenameStub);
          sinon.assert.calledOnce(setCypressTestSuiteTypeStub);
          sinon.assert.calledOnce(setGeolocationStub);
          sinon.assert.calledOnce(setTimezoneStub);
          sinon.assert.calledOnce(setSpecTimeoutStub);
          sinon.assert.calledOnce(setUserSpecsStub);
          sinon.assert.calledOnce(setTestEnvsStub);
          sinon.assert.calledOnce(setBuildTagsStub);
          sinon.assert.calledOnce(setSystemEnvsStub);
          sinon.assert.calledOnce(setLocalStub);
          sinon.assert.calledOnce(setNetworkLogsStub);
          sinon.assert.calledOnce(setLocalModeStub);
          sinon.assert.calledOnce(setLocalIdentifierStub);
          sinon.assert.calledOnce(setLocalConfigFileStub);
          sinon.assert.calledOnce(setHeadedStub);
          sinon.assert.calledOnce(setNoWrapStub);
          sinon.assert.calledOnce(setCypressNpmDependencyStub);
          sinon.assert.calledOnce(setNodeVersionStub);
          sinon.assert.calledOnce(setConfigStub);
          sinon.assert.calledOnce(setCLIModeStub);
          sinon.assert.calledOnce(setOtherConfigsStub);
          sinon.assert.calledOnce(capabilityValidatorStub);
          sinon.assert.calledOnce(getNumberOfSpecFilesStub);
          sinon.assert.calledOnce(getVideoConfigStub);
          sinon.assert.calledOnce(getParallelsStub);
          sinon.assert.calledOnce(setParallelsStub);
          sinon.assert.calledOnce(setRecordCapsStub);
          sinon.assert.calledOnce(setInteractiveCapabilityStub);
          sinon.assert.calledOnce(warnSpecLimitStub);
          sinon.assert.calledOnce(packageInstallerStub);
          sinon.assert.calledOnce(archiverStub);
          sinon.assert.calledTwice(fetchZipSizeStub);
          sinon.assert.calledOnce(fetchFolderSizeStub);
          sinon.assert.calledOnce(zipUploadStub);
          sinon.assert.calledOnce(isUndefinedOrFalseStub);
          sinon.assert.calledOnce(createBuildStub);
          sinon.assert.calledOnce(setProcessHooksStub);
          sinon.assert.calledOnce(exportResultsStub);
          sinon.assert.calledTwice(isUndefinedStub);
          sinon.assert.calledOnce(nonEmptyArrayStub);
          sinon.assert.calledOnce(generateUniqueHashStub);
          sinon.assert.calledTwice(checkErrorStub);
          sinon.assert.match(
            sendUsageReportStub.getCall(0).args,
            [
              bsConfig,
              args,
              `${message}\n${dashboardLink}`,
              messageType,
              errorCode,
              data,
              rawArgs
            ]
          );
        });
    });

    it("with enforce_settings", () => {
      let messageType = Constants.messageTypes.SUCCESS;
      let errorCode = null;
      let message = `Success! ${Constants.userMessages.BUILD_CREATED} with build id: random_build_id`;
      let dashboardLink = `${Constants.userMessages.VISIT_DASHBOARD} ${dashboardUrl}`;
      let data = { user_id: 1234, parallels: 10, time_components: {}, unique_id: 'random_hash', package_error: 'test', checkmd5_error: 'test', build_id: 'random_build_id', test_zip_size: 123, npm_zip_size: 123, node_modules_size: 123, test_suite_zip_upload: 1, package_zip_upload: 1, is_package_diff: false}

      const runs = proxyquire('../../../../bin/commands/runs', {
        '../helpers/utils': {
          normalizeTestReportingEnvVars: normalizeTestReportingEnvVarsStub,
          validateBstackJson: validateBstackJsonStub,
          sendUsageReport: sendUsageReportStub,
          setUsername: setUsernameStub,
          setAccessKey: setAccessKeyStub,
          setBuildName: setBuildNameStub,
          setCypressConfigFilename: setCypressConfigFilenameStub,
          setCypressTestSuiteType: setCypressTestSuiteTypeStub,
          setUserSpecs: setUserSpecsStub,
          setTestEnvs: setTestEnvsStub,
          setSystemEnvs: setSystemEnvsStub,
          setUsageReportingFlag: setUsageReportingFlagStub,
          getParallels: getParallelsStub,
          setParallels: setParallelsStub,
          warnSpecLimit: warnSpecLimitStub,
          getConfigPath: getConfigPathStub,
          setLocal: setLocalStub,
          setLocalMode: setLocalModeStub,
          setupLocalTesting: setupLocalTestingStub,
          setLocalIdentifier: setLocalIdentifierStub,
          setHeaded: setHeadedStub,
          setNoWrap: setNoWrapStub,
          setOtherConfigs: setOtherConfigsStub,
          generateUniqueHash: generateUniqueHashStub,
          exportResults: exportResultsStub,
          deleteResults: deleteResultsStub,
          setDefaults: setDefaultsStub,
          isUndefined: isUndefinedStub,
          getNumberOfSpecFiles: getNumberOfSpecFilesStub,
          setLocalConfigFile: setLocalConfigFileStub,
          setBrowsers: setBrowsersStub,
          setConfig: setConfigStub,
          setEnforceSettingsConfig: setEnforceSettingsConfigStub,
          isUndefinedOrFalse: isUndefinedOrFalseStub,
          stopLocalBinary: stopLocalBinaryStub,
          nonEmptyArray: nonEmptyArrayStub,
          checkError: checkErrorStub,
          setCLIMode: setCLIModeStub,
          setProcessHooks: setProcessHooksStub,
          fetchZipSize: fetchZipSizeStub,
          setGeolocation: setGeolocationStub,
          getVideoConfig: getVideoConfigStub,
          setSpecTimeout: setSpecTimeoutStub,
          setRecordCaps: setRecordCapsStub,
          setDebugMode: setDebugModeStub,
          setNodeVersion: setNodeVersionStub,
          setBuildTags: setBuildTagsStub,
          setNetworkLogs: setNetworkLogsStub,
          setInteractiveCapability: setInteractiveCapabilityStub,
          setTimezone: setTimezoneStub,
          setCypressNpmDependency: setCypressNpmDependencyStub,
          fetchFolderSize: fetchFolderSizeStub,
          processAutoImportDependencies: processAutoImportDependenciesStub
        },
        '../helpers/capabilityHelper': {
          validate: capabilityValidatorStub,
        },
        '../helpers/archiver': {
          archive: archiverStub,
        },
        '../helpers/fileHelpers': {
          deleteZip: deleteZipStub,
          deletePackageArchieve: deletePackageArchieveStub
        },
        '../helpers/zipUpload': {
          zipUpload: zipUploadStub,
        },
        '../helpers/build': {
          createBuild: createBuildStub,
        },
        '../helpers/config': {
          dashboardUrl: dashboardUrl,
          packageDirName: packageDirName,
          packageFileName: packageFileName,
          fileName: fileName,
        },
        '../helpers/checkUploaded': {
          checkUploadedMd5: checkUploadedStub,
        },
        '../helpers/packageInstaller': {
          packageWrapper: packageInstallerStub,
          packageSetupAndInstaller: packageSetupAndInstallerStub
        },
        '../helpers/timeComponents': {
          initTimeComponents: initTimeComponentsStub,
          instrumentEventTime: instrumentEventTimeStub,
          getTimeComponents: getTimeComponentsStub,
          markBlockStart: markBlockStartStub,
          markBlockEnd: markBlockEndStub,
        },
        '../helpers/getInitialDetails': {
          getInitialDetails: getInitialDetailsStub,
        }
      });

      validateBstackJsonStub.returns(Promise.resolve(bsConfigWithEnforceSettings));
      setupLocalTestingStub.returns(Promise.resolve("nothing"));
      capabilityValidatorStub.returns(
        Promise.resolve(Constants.validationMessages.VALIDATED)
      );
      archiverStub.returns(Promise.resolve("Zipping completed"));
      checkUploadedStub.returns(Promise.resolve({ zipUrlPresent: false }));
      packageInstallerStub.returns(Promise.resolve({ packageArchieveCreated: false }));
      zipUploadStub.returns(Promise.resolve("zip uploaded"));
      stopLocalBinaryStub.returns(Promise.resolve("nothing"));
      nonEmptyArrayStub.returns(false);
      checkErrorStub.returns('test');
      getParallelsStub.returns(10);
      createBuildStub.returns(Promise.resolve({ message: 'Success', build_id: 'random_build_id', dashboard_url: dashboardUrl, user_id: 1234 }));
      fetchZipSizeStub.returns(123);
      getInitialDetailsStub.returns(Promise.resolve({user_id: 1234}));
      fetchFolderSizeStub.returns(123);
      packageSetupAndInstallerStub.returns(true);
      isUndefinedOrFalseStub.returns(false);

      return runs(args, rawArgs)
        .then(function (_bsConfig) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          sinon.assert.calledOnce(setDebugModeStub);
          sinon.assert.calledOnce(getConfigPathStub);
          sinon.assert.calledOnce(getConfigPathStub);
          sinon.assert.calledOnce(deleteResultsStub);
          sinon.assert.calledOnce(validateBstackJsonStub);
          sinon.assert.calledOnce(setUsageReportingFlagStub);
          sinon.assert.calledOnce(setDefaultsStub);
          sinon.assert.calledOnce(setUsernameStub);
          sinon.assert.calledOnce(setAccessKeyStub);
          sinon.assert.calledOnce(getInitialDetailsStub);
          sinon.assert.calledOnce(setBuildNameStub);
          sinon.assert.calledOnce(setCypressConfigFilenameStub);
          sinon.assert.calledOnce(setCypressTestSuiteTypeStub);
          sinon.assert.calledOnce(setGeolocationStub);
          sinon.assert.calledOnce(setTimezoneStub);
          sinon.assert.calledOnce(setSpecTimeoutStub);
          sinon.assert.calledOnce(setUserSpecsStub);
          sinon.assert.calledOnce(setTestEnvsStub);
          sinon.assert.calledOnce(setBuildTagsStub);
          sinon.assert.calledOnce(setSystemEnvsStub);
          sinon.assert.calledOnce(setLocalStub);
          sinon.assert.calledOnce(setNetworkLogsStub);
          sinon.assert.calledOnce(setLocalModeStub);
          sinon.assert.calledOnce(setLocalIdentifierStub);
          sinon.assert.calledOnce(setLocalConfigFileStub);
          sinon.assert.calledOnce(setHeadedStub);
          sinon.assert.calledOnce(setNoWrapStub);
          sinon.assert.calledOnce(setCypressNpmDependencyStub);
          sinon.assert.calledOnce(setNodeVersionStub);
          sinon.assert.calledOnce(setConfigStub);
          sinon.assert.calledOnce(setCLIModeStub);
          sinon.assert.calledOnce(setOtherConfigsStub);
          sinon.assert.calledOnce(capabilityValidatorStub);
          sinon.assert.calledOnce(getNumberOfSpecFilesStub);
          sinon.assert.calledOnce(getVideoConfigStub);
          sinon.assert.calledOnce(getParallelsStub);
          sinon.assert.calledOnce(setParallelsStub);
          sinon.assert.calledOnce(setRecordCapsStub);
          sinon.assert.calledOnce(setInteractiveCapabilityStub);
          sinon.assert.calledOnce(warnSpecLimitStub);
          sinon.assert.calledOnce(packageInstallerStub);
          sinon.assert.calledOnce(archiverStub);
          sinon.assert.calledTwice(fetchZipSizeStub);
          sinon.assert.calledOnce(fetchFolderSizeStub);
          sinon.assert.calledOnce(zipUploadStub);
          sinon.assert.calledOnce(isUndefinedOrFalseStub);
          sinon.assert.calledOnce(setEnforceSettingsConfigStub);
          sinon.assert.calledOnce(createBuildStub);
          sinon.assert.calledOnce(setProcessHooksStub);
          sinon.assert.calledOnce(exportResultsStub);
          sinon.assert.calledTwice(isUndefinedStub);
          sinon.assert.calledOnce(nonEmptyArrayStub);
          sinon.assert.calledOnce(generateUniqueHashStub);
          sinon.assert.calledTwice(checkErrorStub);
          sinon.assert.match(
            sendUsageReportStub.getCall(0).args,
            [
              bsConfig,
              args,
              `${message}\n${dashboardLink}`,
              messageType,
              errorCode,
              data,
              rawArgs
            ]
          );
        });
    });
  });

  describe("accessibility platform guard before build start", () => {
    let sandbox, utilsStub, checkAndSetAccessibilityStub, capabilityHelperStub, perBrowserAccessibility;
    const realCapabilityHelper = require("../../../../bin/helpers/capabilityHelper");

    const utilsFunctions = [
      "normalizeTestReportingEnvVars", "setDebugMode", "deleteResults", "setCypressConfigFilename",
      "setUsageReportingFlag", "setDefaults", "setUsername", "setAccessKey", "setBuildName",
      "setCypressTestSuiteType", "setGeolocation", "setTimezone", "setSpecTimeout", "setUserSpecs",
      "setTestEnvs", "setBuildTags", "validateCollectorUrls", "setO11yProcessHooks", "setSystemEnvs",
      "setLocal", "setNetworkLogs", "setLocalMode", "setLocalIdentifier", "setLocalConfigFile",
      "setNoWrap", "processAutoImportDependencies", "setCypressNpmDependency", "setNodeVersion",
      "setConfig", "setCLIMode", "setOtherConfigs", "isJSONInvalid", "sendUsageReport",
    ];

    const loadRuns = () => proxyquire("../../../../bin/commands/runs", {
      "../helpers/utils": utilsStub,
      "../helpers/capabilityHelper": capabilityHelperStub,
      "../helpers/getInitialDetails": { getInitialDetails: sandbox.stub().resolves({}) },
      "../helpers/packageInstaller": { packageSetupAndInstaller: sandbox.stub().resolves({}) },
      "../helpers/atsHelper": { isTurboScaleSession: sandbox.stub().returns(false) },
      "../testObservability/helper/helper": { setTestObservabilityFlags: sandbox.stub().returns([false, true]) },
      "../accessibility-automation/helper": {
        checkAccessibilityPlatform: sandbox.stub().returns(perBrowserAccessibility),
        isAccessibilityPluginLoaded: sandbox.stub().returns(true),
      },
      "../testhub/utils": {
        checkAndSetAccessibility: checkAndSetAccessibilityStub,
        shouldProcessEventForTesthub: sandbox.stub().returns(false),
        findAvailablePort: sandbox.stub().resolves(5348),
      },
    });

    const run = (runSettings, browsers, runArgs = {}) => {
      const config = {
        auth: { username: "random-username", access_key: "random-access-key" },
        browsers,
        run_settings: Object.assign({ cypress_config_file: "cypress.config.js" }, runSettings),
      };
      utilsStub.validateBstackJson.resolves(config);
      return loadRuns()(Object.assign({}, args, runArgs), rawArgs).catch(() => {});
    };

    const chrome = [{ browser: "chrome", os: "Windows 10", versions: ["latest"] }];

    beforeEach(() => {
      sandbox = sinon.createSandbox();
      utilsStub = {};
      utilsFunctions.forEach((name) => { utilsStub[name] = sandbox.stub(); });
      utilsStub.validateBstackJson = sandbox.stub();
      utilsStub.getConfigPath = sandbox.stub().returns("browserstack.json");
      utilsStub.getErrorCodeFromMsg = sandbox.stub().returns("random-error-code");
      utilsStub.setHeaded = sandbox.stub().callsFake((bsConfig, runArgs) => {
        if (runArgs.headed === true) bsConfig.run_settings.headless = false;
      });
      utilsStub.setBrowsers = sandbox.stub().resolves();
      checkAndSetAccessibilityStub = sandbox.stub();
      perBrowserAccessibility = false;
      capabilityHelperStub = {
        validate: sandbox.stub().rejects("random-error"),
        getAccessibilityPlatforms: sandbox.spy(realCapabilityHelper.getAccessibilityPlatforms),
      };
      sandbox.stub(logger, "warn");
    });

    afterEach(() => {
      sandbox.restore();
    });

    it("disables accessibility before build start when headless is unset", () => {
      return run({ accessibility: true }, chrome).then(() => {
        sinon.assert.calledOnceWithExactly(checkAndSetAccessibilityStub, sinon.match.object, false);
      });
    });

    it("disables accessibility before build start when headless is true", () => {
      return run({ accessibility: true, headless: true }, chrome).then(() => {
        sinon.assert.calledOnceWithExactly(checkAndSetAccessibilityStub, sinon.match.object, false);
      });
    });

    it("keeps accessibility when headless is false", () => {
      return run({ accessibility: true, headless: "false" }, chrome).then(() => {
        sinon.assert.calledOnceWithExactly(checkAndSetAccessibilityStub, sinon.match.object, true);
      });
    });

    it("keeps accessibility when --headed is passed", () => {
      return run({ accessibility: true }, chrome, { headed: true }).then(() => {
        sinon.assert.callOrder(utilsStub.setHeaded, utilsStub.setBrowsers, capabilityHelperStub.getAccessibilityPlatforms, checkAndSetAccessibilityStub);
        sinon.assert.calledOnceWithExactly(checkAndSetAccessibilityStub, sinon.match.object, true);
      });
    });

    it("disables accessibility when no platform is Chrome", () => {
      return run({ accessibility: true, headless: false }, [{ browser: "firefox", os: "Windows 10", versions: ["latest"] }]).then(() => {
        sinon.assert.calledOnceWithExactly(checkAndSetAccessibilityStub, sinon.match.object, false);
      });
    });

    it("keeps accessibility when at least one platform supports it", () => {
      return run({ accessibility: true, headless: false }, [
        { browser: "firefox", os: "Windows 10", versions: ["latest"] },
        { browser: "chrome", os: "Windows 10", versions: ["latest"] },
      ]).then(() => {
        sinon.assert.calledOnceWithExactly(checkAndSetAccessibilityStub, sinon.match.object, true);
      });
    });

    it("keeps a per-browser accessibility request when --browser replaces the browser list", () => {
      perBrowserAccessibility = true;
      utilsStub.setBrowsers = sandbox.stub().callsFake((bsConfig) => {
        bsConfig.browsers = [{ browser: "chrome", os: "Windows 10", versions: ["latest"] }];
        return Promise.resolve();
      });
      return run({ headless: false }, [{ browser: "chrome", os: "Windows 10", versions: ["latest"], accessibility: true }], { browser: "chrome" }).then(() => {
        sinon.assert.calledOnceWithExactly(checkAndSetAccessibilityStub, sinon.match.object, true);
      });
    });

    it("keeps a browser entry's explicit accessibility false", () => {
      return run({ accessibility: true, headless: false }, [{ browser: "chrome", os: "Windows 10", versions: ["latest"], accessibility: false }]).then(() => {
        sinon.assert.calledOnceWithExactly(checkAndSetAccessibilityStub, sinon.match.object, false);
      });
    });

    it("warns only for browsers that requested accessibility when the request is per-browser", () => {
      perBrowserAccessibility = true;
      return run({ headless: false }, [
        { browser: "chrome", os: "Windows 10", versions: ["latest"], accessibility: true },
        { browser: "firefox", os: "Windows 10", versions: ["latest"] },
      ]).then(() => {
        sinon.assert.notCalled(logger.warn);
        sinon.assert.calledOnceWithExactly(checkAndSetAccessibilityStub, sinon.match.object, true);
      });
    });

    it("warns for a --browser override when a per-browser request cannot scan", () => {
      perBrowserAccessibility = true;
      utilsStub.setBrowsers = sandbox.stub().callsFake((bsConfig) => {
        bsConfig.browsers = [{ browser: "chrome", os: "Windows 10", versions: ["latest"] }];
        return Promise.resolve();
      });
      return run({}, [{ browser: "chrome", os: "Windows 10", versions: ["latest"], accessibility: true }], { browser: "chrome" }).then(() => {
        sinon.assert.calledWithMatch(logger.warn, /disabled for Windows 10-chrome/);
        sinon.assert.calledOnceWithExactly(checkAndSetAccessibilityStub, sinon.match.object, false);
      });
    });

    it("warns for a --browser override when root accessibility is false and a per-browser request cannot scan", () => {
      perBrowserAccessibility = true;
      utilsStub.setBrowsers = sandbox.stub().callsFake((bsConfig) => {
        bsConfig.browsers = [{ browser: "chrome", os: "Windows 10", versions: ["latest"] }];
        return Promise.resolve();
      });
      return run({ accessibility: false }, [{ browser: "chrome", os: "Windows 10", versions: ["latest"], accessibility: true }], { browser: "chrome" }).then(() => {
        sinon.assert.calledOnce(logger.warn);
        sinon.assert.calledWithMatch(logger.warn, /disabled for Windows 10-chrome/);
        sinon.assert.calledOnceWithExactly(checkAndSetAccessibilityStub, sinon.match.object, false);
      });
    });

    it("does not warn for an unflagged browser when root accessibility is false and another browser requests it", () => {
      perBrowserAccessibility = true;
      return run({ accessibility: false, headless: false }, [
        { browser: "chrome", os: "Windows 10", versions: ["latest"], accessibility: true },
        { browser: "firefox", os: "Windows 10", versions: ["latest"] },
      ]).then(() => {
        sinon.assert.notCalled(logger.warn);
        sinon.assert.calledOnceWithExactly(checkAndSetAccessibilityStub, sinon.match.object, true);
      });
    });

    it("warns exactly once for a root-level request on a headless run", () => {
      return run({ accessibility: true }, chrome).then(() => {
        sinon.assert.calledOnce(logger.warn);
        sinon.assert.calledWithMatch(logger.warn, /disabled for Windows 10-chrome.*headless/);
      });
    });

    it("warns once for a non-Chrome browser with a root-level request", () => {
      return run({ accessibility: true, headless: false }, [{ browser: "firefox", os: "Windows 10", versions: ["latest"] }]).then(() => {
        sinon.assert.calledOnce(logger.warn);
        sinon.assert.calledWithMatch(logger.warn, /disabled for Windows 10-firefox.*only on Chrome browsers/);
        sinon.assert.calledOnceWithExactly(checkAndSetAccessibilityStub, sinon.match.object, false);
      });
    });

    it("does not resolve platforms when accessibility is not requested", () => {
      return run({}, chrome).then(() => {
        sinon.assert.notCalled(capabilityHelperStub.getAccessibilityPlatforms);
      });
    });
  });
});
