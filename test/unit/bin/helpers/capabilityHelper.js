const chai = require("chai"),
  chaiAsPromised = require("chai-as-promised"),
  fs = require('fs'),
  sinon = require('sinon');

const capabilityHelper = require("../../../../bin/helpers/capabilityHelper"),
  Constants = require("../../../../bin/helpers/constants"),
  testhubUtils = require("../../../../bin/testhub/utils"),
  o11yHelper = require("../../../../bin/testObservability/helper/helper"),
  logger = require("../../../../bin/helpers/logger").winstonLogger;

chai.use(chaiAsPromised);
logger.transports["console.info"].silent = true;

describe("capabilityHelper.js", () => {

  describe("caps", () => {
    it("handle missing auth params", () => {
      let zip_url = "bs://<random_id>";
      let incorrectBsConfig = {};
      return capabilityHelper
        .caps(incorrectBsConfig, { zip_url: zip_url })
        .then(function (data) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          chai.assert.equal(error, Constants.validationMessages.INCORRECT_AUTH_PARAMS);
        });
    });

    it("handle missing browsers", () => {
      let zip_url = "bs://<random_id>";
      let incorrectBsConfig = {
        auth: {
          username: "random",
          access_key: "random",
        }
      };
      return capabilityHelper
        .caps(incorrectBsConfig, { zip_url: zip_url })
        .then(function (data) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          chai.assert.equal(error, Constants.validationMessages.EMPTY_BROWSER_LIST);
        });
    });

    it("handle cypress version passed", () => {
      let zip_url = "bs://<random>";
      let cypress_version = "version"
      let bsConfig = {
        auth: {
          username: "random",
          access_key: "random",
        },
        browsers: [
          {
            browser: "chrome",
            os: "Windows 10",
            versions: ["78", "77"],
          },
        ],
        run_settings: {
          cypress_version: cypress_version
        },
        connection_settings: {
          local: true
        }
      };
      return capabilityHelper
        .caps(bsConfig, { zip_url: zip_url })
        .then(function (data) {
          chai.assert.equal(JSON.parse(JSON.parse(data).run_settings).cypress_version, cypress_version);
        })
        .catch((error) => {
          chai.assert.fail("Promise error");
        });
    });

    it("tells Rails it supports Cypress.expose()", () => {
      let zip_url = "bs://<random>";
      let bsConfig = {
        auth: {
          username: "random",
          access_key: "random",
        },
        browsers: [
          {
            browser: "chrome",
            os: "Windows 10",
            versions: ["78"],
          },
        ],
        run_settings: {
          cypress_version: "16"
        },
        connection_settings: {
          local: false
        }
      };
      return capabilityHelper
        .caps(bsConfig, { zip_url: zip_url })
        .then(function (data) {
          chai.assert.equal(JSON.parse(JSON.parse(data).run_settings).cypressExposeSupport, true);
        })
        .catch((error) => {
          chai.assert.fail("Promise error");
        });
    });

    describe("cypress_version sent with accessibility", () => {
      const sentRunSettings = (runSettings) => {
        let bsConfig = {
          auth: { username: "random", access_key: "random" },
          browsers: [{ browser: "chrome", os: "Windows 10", versions: ["78"] }],
          run_settings: runSettings,
          connection_settings: { local: false }
        };
        return capabilityHelper
          .caps(bsConfig, { zip_url: "bs://<random>" })
          .then((data) => ({ sent: JSON.parse(JSON.parse(data).run_settings), bsConfig }));
      };

      it("asks for Cypress 15 when accessibility is on and no version is given", () => {
        return sentRunSettings({ accessibility: true }).then(({ sent, bsConfig }) => {
          chai.assert.equal(sent.cypress_version, "15");
          chai.assert.isUndefined(bsConfig.run_settings.cypress_version);
        });
      });

      it("keeps the user's version when accessibility is on", () => {
        return sentRunSettings({ accessibility: true, cypress_version: "15.10.0" }).then(({ sent }) => {
          chai.assert.equal(sent.cypress_version, "15.10.0");
        });
      });

      it("sends no version when accessibility is off and none is given", () => {
        return sentRunSettings({ accessibility: false }).then(({ sent }) => {
          chai.assert.isUndefined(sent.cypress_version);
        });
      });

      // Rails runs 16.2.0 for any 16.x it doesn't list, so every Cypress 16 request needs it.
      ["16", "16.latest", "16.latest-1", "16.2", "16.0.0", "16.1.0", "16.1.1", "16.2.0", "16.2.1", "16.3.0"].forEach((version) => {
        it(`adds forceHttp1=true for accessibility on cypress_version ${version}`, () => {
          return sentRunSettings({ accessibility: true, cypress_version: version }).then(({ sent, bsConfig }) => {
            chai.assert.equal(sent.config, "forceHttp1=true");
            chai.assert.isUndefined(bsConfig.run_settings.config);
          });
        });
      });

      it("keeps the user's other config keys when adding forceHttp1", () => {
        return sentRunSettings({ accessibility: true, cypress_version: "16.2.0", config: "video=false,baseUrl=https://x.test" }).then(({ sent }) => {
          chai.assert.equal(sent.config, "video=false,baseUrl=https://x.test,forceHttp1=true");
        });
      });

      ["forceHttp1=false", "video=true, forceHttp1 = false"].forEach((config) => {
        it(`does not override a forceHttp1 the user set (${config})`, () => {
          return sentRunSettings({ accessibility: true, cypress_version: "16", config }).then(({ sent }) => {
            chai.assert.equal(sent.config, config);
          });
        });
      });

      [
        ["accessibility on, Cypress 15", { accessibility: true, cypress_version: "15.21.1" }],
        ["accessibility on, no version (pinned to 15)", { accessibility: true }],
        ["accessibility off, Cypress 16", { accessibility: false, cypress_version: "16.2.0" }],
        ["accessibility on, cypress_version latest", { accessibility: true, cypress_version: "latest" }],
        ["accessibility on, Cypress 17", { accessibility: true, cypress_version: "17.0.0" }],
      ].forEach(([name, runSettings]) => {
        it(`does not add forceHttp1 for ${name}`, () => {
          return sentRunSettings(runSettings).then(({ sent }) => {
            chai.assert.isUndefined(sent.config);
          });
        });
      });
    });

    it("handle empty test_suite", () => {
      let zip_url = undefined;
      let incorrectBsConfig = {
        auth: {
          username: "random",
          access_key: "random",
        },
        browsers: [
          {
            browser: "chrome",
            os: "Windows 10",
            versions: ["78", "77"],
          },
        ],
      };
      return capabilityHelper
        .caps(incorrectBsConfig, { zip_url: zip_url })
        .then(function (data) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          chai.assert.equal(error, "Test suite is empty");
        });
    });

    it("handle local set to true", () => {
      let zip_url = "bs://<random>";
      let bsConfig = {
        auth: {
          username: "random",
          access_key: "random",
        },
        browsers: [
          {
            browser: "chrome",
            os: "Windows 10",
            versions: ["78", "77"],
          },
        ],
        run_settings: {
          cypress_version: "cypress_version"
        },
        connection_settings: {
          local: true
        }
      };
      return capabilityHelper
        .caps(bsConfig, { zip_url: zip_url })
        .then(function (data) {
          chai.assert.equal(JSON.parse(data).local, true);
        })
        .catch((error) => {
          chai.assert.fail("Promise error");
        });
    });

    it("handle local set to false", () => {
      let zip_url = "bs://<random>";
      let bsConfig = {
        auth: {
          username: "random",
          access_key: "random",
        },
        browsers: [
          {
            browser: "chrome",
            os: "Windows 10",
            versions: ["78", "77"],
          },
        ],
        connection_settings: {
          local: false,
        },
        run_settings: {
        }
      };
      return capabilityHelper
        .caps(bsConfig, { zip_url: zip_url })
        .then(function (data) {
          chai.assert.equal(JSON.parse(data).local, false);
        })
        .catch((error) => {
          chai.assert.fail("Promise error");
        });
    });

    context("handle local_identifier set when local binary spawned", () => {
      beforeEach(() => {
        process.env.BSTACK_CYPRESS_LOCAL_BINARY_RUNNING = "true";
      });

      afterEach(() => {
        delete process.env.BSTACK_CYPRESS_LOCAL_BINARY_RUNNING;
      });

      it("handle local_identifier set", () => {
        let zip_url = "bs://<random>";
        let bsConfig = {
          auth: {
            username: "random",
            access_key: "random",
          },
          browsers: [
            {
              browser: "chrome",
              os: "Windows 10",
              versions: ["78", "77"],
            },
          ],
          connection_settings: {
            local: true,
            local_identifier: "abc"
          },
          run_settings: {
          }
        };
        return capabilityHelper
          .caps(bsConfig, { zip_url: zip_url })
          .then(function (data) {
            let parsed_data = JSON.parse(data);
            chai.assert.equal(parsed_data.local, true);
            chai.assert.equal(parsed_data.localIdentifier, "abc");
          })
          .catch((error) => {
            chai.assert.fail("Promise error");
          });
      });
    });

    it("handle local_identifier not set", () => {
      let zip_url = "bs://<random>";
      let bsConfig = {
        auth: {
          username: "random",
          access_key: "random",
        },
        browsers: [
          {
            browser: "chrome",
            os: "Windows 10",
            versions: ["78", "77"],
          },
        ],
        connection_settings: {
          local: true,
        },
        run_settings: {
        }
      };
      return capabilityHelper
        .caps(bsConfig, { zip_url: zip_url })
        .then(function (data) {
          let parsed_data = JSON.parse(data);
          chai.assert.equal(parsed_data.local, true);
          chai.assert.equal(parsed_data.localIdentifier, null);
        })
        .catch((error) => {
          chai.assert.fail("Promise error");
        });
    });

    it("handle default vars for run_settings", () => {
      let zip_url = "bs://<random>";
      let bsConfig = {
        auth: {
          username: "random",
          access_key: "random",
        },
        browsers: [
          {
            browser: "chrome",
            os: "Windows 10",
            versions: ["78", "77"],
          },
        ],
        run_settings: {
        }
      };
      return capabilityHelper
        .caps(bsConfig, { zip_url: zip_url })
        .then(function (data) {
          let parsed_data = JSON.parse(data);
          chai.assert.equal(parsed_data.project, "project-name");
          chai.assert.equal(parsed_data.customBuildName, "build-name");
          chai.assert.equal(parsed_data.callbackURL, null);
          chai.assert.equal(parsed_data.callbackURL, null);
        })
        .catch((error) => {
          chai.assert.fail("Promise error");
        });
    });

    it("handle run_settings", () => {
      let zip_url = "bs://<random>";
      let bsConfig = {
        auth: {
          username: "random",
          access_key: "random",
        },
        browsers: [
          {
            browser: "chrome",
            os: "Windows 10",
            versions: ["78", "77"],
          },
        ],
        run_settings: {
          project_name: "sample project",
          build_name: "sample build",
          callback_url: "random url",
          project_notify_URL: "random url",
        },
      };
      return capabilityHelper
        .caps(bsConfig, { zip_url: zip_url })
        .then(function (data) {
          let parsed_data = JSON.parse(data);
          chai.assert.equal(parsed_data.project, "sample project");
          chai.assert.equal(parsed_data.customBuildName, "sample build");
          chai.assert.equal(parsed_data.callbackURL, "random url");
          chai.assert.equal(parsed_data.callbackURL, "random url");
        })
        .catch((error) => {
          chai.assert.fail("Promise error");
        });
    });

    context("specs and env from run_setting", () => {
      it("sets specs list is present", () => {
        let specsList = "spec1,spec2";
        let zip_url = "bs://<random>";
        let bsConfig = {
          auth: {
            username: "random",
            access_key: "random",
          },
          browsers: [
            {
              browser: "chrome",
              os: "Windows 10",
              versions: ["78", "77"],
            },
          ],
          run_settings: {
            specs: specsList
          },
        };

        return capabilityHelper
          .caps(bsConfig, { zip_url: zip_url })
          .then(function (data) {
            let parsed_data = JSON.parse(JSON.parse(data).run_settings);
            chai.assert.equal(parsed_data.specs, specsList);
            chai.assert.equal(parsed_data.env, undefined);
          })
          .catch((error) => {
            chai.assert.fail("Promise error");
          });
      });

      it("sets env list is present", () => {
        let envList = "env1=value1,env2=value2";
        let zip_url = "bs://<random>";
        let bsConfig = {
          auth: {
            username: "random",
            access_key: "random",
          },
          browsers: [
            {
              browser: "chrome",
              os: "Windows 10",
              versions: ["78", "77"],
            },
          ],
          run_settings: {
            env: envList
          },
        };

        return capabilityHelper
          .caps(bsConfig, { zip_url: zip_url })
          .then(function (data) {
            let parsed_data = JSON.parse(JSON.parse(data).run_settings);
            chai.assert.equal(parsed_data.env, envList);
            chai.assert.equal(parsed_data.specs, undefined);
          })
          .catch((error) => {
            chai.assert.fail("Promise error");
          });
      });

      it("sets both specs and env list is present", () => {
        let specsList = "spec1,spec2";
        let envList = "env1=value1,env2=value2";
        let zip_url = "bs://<random>";
        let bsConfig = {
          auth: {
            username: "random",
            access_key: "random",
          },
          browsers: [
            {
              browser: "chrome",
              os: "Windows 10",
              versions: ["78", "77"],
            },
          ],
          run_settings: {
            specs: specsList,
            env: envList
          },
        };

        return capabilityHelper
          .caps(bsConfig, { zip_url: zip_url })
          .then(function (data) {
            let parsed_data = JSON.parse(JSON.parse(data).run_settings);
            chai.assert.equal(parsed_data.specs, specsList);
            chai.assert.equal(parsed_data.env, envList);
          })
          .catch((error) => {
            chai.assert.fail("Promise error");
          });
      });

      it("both specs and env list is not present", () => {
        let zip_url = "bs://<random>";
        let bsConfig = {
          auth: {
            username: "random",
            access_key: "random",
          },
          browsers: [
            {
              browser: "chrome",
              os: "Windows 10",
              versions: ["78", "77"],
            },
          ],
          run_settings: {
          },
        };

        return capabilityHelper
          .caps(bsConfig, { zip_url: zip_url })
          .then(function (data) {
            let parsed_data = JSON.parse(JSON.parse(data).run_settings);
            chai.assert.equal(parsed_data.specs, undefined);
            chai.assert.equal(parsed_data.env, undefined);
          })
          .catch((error) => {
            chai.assert.fail("Promise error");
          });
      });
    });

    context("headless in run_settings", () => {
      it("sets headless if false", () => {
        let headless = false;
        let zip_url = "bs://<random>";
        let bsConfig = {
          auth: {
            username: "random",
            access_key: "random",
          },
          browsers: [
            {
              browser: "chrome",
              os: "Windows 10",
              versions: ["78", "77"],
            },
          ],
          run_settings: {
            headless: headless
          },
        };

        return capabilityHelper
          .caps(bsConfig, { zip_url: zip_url })
          .then(function (data) {
            let parsed_data = JSON.parse(JSON.parse(data).run_settings);
            chai.assert.equal(parsed_data.headless, headless);
            chai.assert.equal(parsed_data.env, undefined);
          })
          .catch((error) => {
            chai.assert.fail("Promise error");
          });
      });

      it("sets headless if string false", () => {
        let headless = "false";
        let zip_url = "bs://<random>";
        let bsConfig = {
          auth: {
            username: "random",
            access_key: "random",
          },
          browsers: [
            {
              browser: "chrome",
              os: "Windows 10",
              versions: ["78", "77"],
            },
          ],
          run_settings: {
            headless: headless
          },
        };

        return capabilityHelper
          .caps(bsConfig, { zip_url: zip_url })
          .then(function (data) {
            let parsed_data = JSON.parse(JSON.parse(data).run_settings);
            chai.assert.equal(parsed_data.headless, headless);
            chai.assert.equal(parsed_data.env, undefined);
          })
          .catch((error) => {
            chai.assert.fail("Promise error");
          });
      });

      it("does not set headless if true", () => {
        let headless = true;
        let zip_url = "bs://<random>";
        let bsConfig = {
          auth: {
            username: "random",
            access_key: "random",
          },
          browsers: [
            {
              browser: "chrome",
              os: "Windows 10",
              versions: ["78", "77"],
            },
          ],
          run_settings: {
            headless: headless
          },
        };

        return capabilityHelper
          .caps(bsConfig, { zip_url: zip_url })
          .then(function (data) {
            let parsed_data = JSON.parse(data);
            chai.assert.equal(parsed_data.headless, undefined);
            chai.assert.equal(parsed_data.env, undefined);
          })
          .catch((error) => {
            chai.assert.fail("Promise error");
          });
      });

      it("does not set headless if truthy", () => {
        let headless = "enable";
        let zip_url = "bs://<random>";
        let bsConfig = {
          auth: {
            username: "random",
            access_key: "random",
          },
          browsers: [
            {
              browser: "chrome",
              os: "Windows 10",
              versions: ["78", "77"],
            },
          ],
          run_settings: {
            headless: headless
          },
        };

        return capabilityHelper
          .caps(bsConfig, { zip_url: zip_url })
          .then(function (data) {
            let parsed_data = JSON.parse(data);
            chai.assert.equal(parsed_data.headless, undefined);
            chai.assert.equal(parsed_data.env, undefined);
          })
          .catch((error) => {
            chai.assert.fail("Promise error");
          });
      });
    });

    context("testhub build attribution", () => {
      const bsConfig = {
        auth: {
          username: "random",
          access_key: "random",
        },
        browsers: [
          {
            browser: "chrome",
            os: "Windows 10",
            versions: ["78"],
          },
        ],
        run_settings: {},
      };
      const productMap = {
        observability: true,
        accessibility: false,
        percy: false,
        automate: true,
        app_automate: false,
      };
      let productMapStub;
      let originalTesthubUuid;

      beforeEach(() => {
        originalTesthubUuid = process.env.BROWSERSTACK_TESTHUB_UUID;
        productMapStub = sinon.stub(testhubUtils, "getProductMap").returns(productMap);
      });

      afterEach(() => {
        productMapStub.restore();
        if (originalTesthubUuid === undefined) {
          delete process.env.BROWSERSTACK_TESTHUB_UUID;
        } else {
          process.env.BROWSERSTACK_TESTHUB_UUID = originalTesthubUuid;
        }
      });

      it("stamps the testhub build uuid and the product map on the caps", () => {
        process.env.BROWSERSTACK_TESTHUB_UUID = "some-testhub-build-uuid";
        return capabilityHelper
          .caps(bsConfig, { zip_url: "bs://<random>" })
          .then(function (data) {
            let parsed_data = JSON.parse(data);
            chai.assert.equal(parsed_data.testhubBuildUuid, "some-testhub-build-uuid");
            chai.assert.deepEqual(parsed_data.buildProductMap, productMap);
            sinon.assert.calledWith(productMapStub, bsConfig);
          });
      });

      it("stamps an empty testhub build uuid when build start produced none", () => {
        delete process.env.BROWSERSTACK_TESTHUB_UUID;
        return capabilityHelper
          .caps(bsConfig, { zip_url: "bs://<random>" })
          .then(function (data) {
            let parsed_data = JSON.parse(data);
            chai.assert.equal(parsed_data.testhubBuildUuid, "");
            chai.assert.isTrue(Object.prototype.hasOwnProperty.call(parsed_data, "testhubBuildUuid"));
            chai.assert.deepEqual(parsed_data.buildProductMap, productMap);
          });
      });
    });

    // These exercise the REAL getProductMap rather than a stub, because the thing under test is
    // what the map SAYS, not that it is attached.
    context("testhub build attribution — product map reflects reality", () => {
      const ENV = ["BROWSERSTACK_TEST_OBSERVABILITY", "BROWSERSTACK_TESTHUB_UUID",
                   "BROWSERSTACK_TEST_ACCESSIBILITY", "BROWSERSTACK_AUTOMATION"];
      let saved;

      const bsConfigFor = (testObservability) => ({
        auth: { username: "random", access_key: "random" },
        browsers: [{ browser: "chrome", os: "Windows 10", versions: ["78"] }],
        run_settings: { cypress_config_file: "./cypress.config.js" },
        testObservability,
      });

      beforeEach(() => {
        saved = {};
        ENV.forEach((k) => { saved[k] = process.env[k]; });
        delete process.env.BROWSERSTACK_TEST_OBSERVABILITY;
        process.env.BROWSERSTACK_TEST_ACCESSIBILITY = "false";
        process.env.BROWSERSTACK_AUTOMATION = "true";
      });

      afterEach(() => {
        ENV.forEach((k) => {
          if (saved[k] === undefined) delete process.env[k];
          else process.env[k] = saved[k];
        });
      });

      it("carries observability:false when the user explicitly disabled it in config", () => {
        const bsConfig = bsConfigFor(false);
        o11yHelper.setTestObservabilityFlags(bsConfig);
        chai.assert.equal(process.env.BROWSERSTACK_TEST_OBSERVABILITY, "false", "precondition");

        return capabilityHelper
          .caps(bsConfig, { zip_url: "bs://<random>" })
          .then(function (data) {
            const parsed_data = JSON.parse(data);
            chai.assert.isFalse(parsed_data.buildProductMap.observability);
            chai.assert.equal(parsed_data.testhubBuildUuid, "");
          });
      });

      it("carries observability:true when the user asked for it and build start succeeded", () => {
        const bsConfig = bsConfigFor(true);
        o11yHelper.setTestObservabilityFlags(bsConfig);
        process.env.BROWSERSTACK_TESTHUB_UUID = "a-real-build-uuid";

        return capabilityHelper
          .caps(bsConfig, { zip_url: "bs://<random>" })
          .then(function (data) {
            const parsed_data = JSON.parse(data);
            chai.assert.isTrue(parsed_data.buildProductMap.observability);
            chai.assert.equal(parsed_data.testhubBuildUuid, "a-real-build-uuid");
          });
      });

      it("flips observability to false and drops the null sentinel when build start failed", () => {
        const bsConfig = bsConfigFor(true);
        o11yHelper.setTestObservabilityFlags(bsConfig);
        chai.assert.equal(process.env.BROWSERSTACK_TEST_OBSERVABILITY, "true", "precondition");

        const errorStub = sinon.stub(logger, "error");
        try {
          testhubUtils.handleErrorForObservability();
        } finally {
          errorStub.restore();
        }
        chai.assert.equal(process.env.BROWSERSTACK_TESTHUB_UUID, "null", "sentinel is what we guard against");

        return capabilityHelper
          .caps(bsConfig, { zip_url: "bs://<random>" })
          .then(function (data) {
            const parsed_data = JSON.parse(data);
            chai.assert.isFalse(parsed_data.buildProductMap.observability);
            chai.assert.equal(parsed_data.testhubBuildUuid, "",
              'the "null" sentinel must never be stamped as a uuid');
          });
      });
    });
  });

  describe("addCypressZipStartLocation", () => {
    it("returns correct zip start location", () => {
      let runSettings = {
        home_directory: "/some/path",
        cypressConfigFilePath: "/some/path/that/is/nested/file.json"
      };
      capabilityHelper.addCypressZipStartLocation(runSettings);
      chai.assert.equal(runSettings.cypressZipStartLocation, "that/is/nested");
    });
  });

  describe("validate", () => {

    describe("validate cypress_version when accessibility is on", () => {
      let savedA11yEnv;
      const a11yConfig = (runSettings) => ({
        auth: {},
        browsers: [{ browser: "chrome", os: "Windows 10", versions: ["78"] }],
        run_settings: runSettings,
      });
      const validateError = (bsConfig) =>
        capabilityHelper.validate(bsConfig, { parallels: undefined }).then(() => undefined, (error) => error);

      beforeEach(() => {
        savedA11yEnv = process.env.BROWSERSTACK_TEST_ACCESSIBILITY;
        delete process.env.BROWSERSTACK_TEST_ACCESSIBILITY;
      });

      afterEach(() => {
        if (savedA11yEnv === undefined) delete process.env.BROWSERSTACK_TEST_ACCESSIBILITY;
        else process.env.BROWSERSTACK_TEST_ACCESSIBILITY = savedA11yEnv;
      });

      ["17", "17.0.0", "17.latest", 18].forEach((version) => {
        it(`rejects cypress_version ${version} with accessibility on`, () => {
          return validateError(a11yConfig({ accessibility: true, cypress_version: version })).then((error) => {
            chai.assert.equal(error, Constants.validationMessages.ACCESSIBILITY_CYPRESS_VERSION_UNSUPPORTED);
          });
        });
      });

      it("rejects cypress_version 17 when accessibility is on through BROWSERSTACK_TEST_ACCESSIBILITY", () => {
        process.env.BROWSERSTACK_TEST_ACCESSIBILITY = 'true';
        return validateError(a11yConfig({ cypress_version: "17" })).then((error) => {
          chai.assert.equal(error, Constants.validationMessages.ACCESSIBILITY_CYPRESS_VERSION_UNSUPPORTED);
        });
      });

      [
        ["cypress_version 15 with accessibility on", { accessibility: true, cypress_version: "15" }],
        ["cypress_version 16 with accessibility on", { accessibility: true, cypress_version: "16" }],
        ["cypress_version 16.2.0 with accessibility on", { accessibility: true, cypress_version: "16.2.0" }],
        ["no cypress_version with accessibility on", { accessibility: "true" }],
        ["cypress_version 17 with accessibility off", { accessibility: false, cypress_version: "17" }],
        ["cypress_version 17 without accessibility", { cypress_version: "17" }],
      ].forEach(([name, runSettings]) => {
        it(`does not reject ${name} for accessibility`, () => {
          return validateError(a11yConfig(runSettings)).then((error) => {
            chai.assert.notEqual(error, Constants.validationMessages.ACCESSIBILITY_CYPRESS_VERSION_UNSUPPORTED);
          });
        });
      });
    });

    describe("validate parallels specified in bsconfig and arguments", () => {
      beforeEach(() => {
        //Stub for cypress json validation
        sinon.stub(fs, 'existsSync').returns(true);
        sinon.stub(fs, 'readFileSync').returns("{}");

        bsConfig = {
          auth: {},
          browsers: [
            {
              browser: "chrome",
              os: "Windows 10",
              versions: ["78", "77"],
            },
          ],
          run_settings: {
            cypress_proj_dir: "random path",
            cypressConfigFilePath: "random path",
            cypress_config_filename: "false"
          },
          connection_settings: {local: false}
        };
      });

      afterEach(() => {
        fs.existsSync.restore();
        fs.readFileSync.restore();
      });

      it("validate parallels present in arguments (not a number) when specified (valid) in bsconfig run_settings", () => {
        bsConfig.run_settings.parallels = 10;
        return capabilityHelper
          .validate(bsConfig, { parallels: 'cypress' })
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(error, Constants.validationMessages.INVALID_PARALLELS_CONFIGURATION);
          });
      });

      it("validate parallels present in arguments (float) when specified (valid) in bsconfig run_settings", () => {
        bsConfig.run_settings.parallels = 10;
        return capabilityHelper
          .validate(bsConfig, { parallels: '1.234' })
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(error, Constants.validationMessages.INVALID_PARALLELS_CONFIGURATION);
          });
      });

      it("validate parallels present in arguments (negative value < -1) when specified (valid) in bsconfig run_settings", () => {
        bsConfig.run_settings.parallels = 10;
        return capabilityHelper
          .validate(bsConfig, { parallels: -200 })
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(error, Constants.validationMessages.INVALID_PARALLELS_CONFIGURATION);
          });
      });

      it("validate parallels present in arguments (zero) when specified (valid) in bsconfig run_settings", () => {
        bsConfig.run_settings.parallels = 10;
        return capabilityHelper
          .validate(bsConfig, { parallels: 0 })
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(error, Constants.validationMessages.INVALID_PARALLELS_CONFIGURATION);
          });
      });

      it("validate parallels present in arguments (not a number) when not specified in bsconfig run_settings", () => {
        return capabilityHelper
          .validate(bsConfig, { parallels: 'cypress' })
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(error, Constants.validationMessages.INVALID_PARALLELS_CONFIGURATION);
          });
      });

      it("validate parallels present in arguments (float) when not specified in bsconfig run_settings", () => {
        return capabilityHelper
          .validate(bsConfig, { parallels: '1.234' })
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(error, Constants.validationMessages.INVALID_PARALLELS_CONFIGURATION);
          });
      });

      it("validate parallels present in arguments (negative value < -1) when not specified in bsconfig run_settings", () => {
        return capabilityHelper
          .validate(bsConfig, { parallels: -200 })
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(error, Constants.validationMessages.INVALID_PARALLELS_CONFIGURATION);
          });
      });

      it("validate parallels present in arguments (zero) when specified not in bsconfig run_settings", () => {
        return capabilityHelper
          .validate(bsConfig, { parallels: 0 })
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(error, Constants.validationMessages.INVALID_PARALLELS_CONFIGURATION);
          });
      });

      it("validate parallels present in bsconfig run settings (not a number) when not specified in arguments", () => {

        bsConfig.run_settings.parallels = "cypress";

        return capabilityHelper
          .validate(bsConfig, { parallels: undefined })
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(error, Constants.validationMessages.INVALID_PARALLELS_CONFIGURATION);
          });
      });

      it("validate parallels present in bsconfig run settings (float) when not specified in arguments", () => {
        bsConfig.run_settings.parallels = "1.234";

        return capabilityHelper
          .validate(bsConfig, { parallels: undefined })
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(error, Constants.validationMessages.INVALID_PARALLELS_CONFIGURATION);
          });
      });

      it("validate parallels present in bsconfig run settings (negative value < -1) when not specified in arguments", () => {
        bsConfig.run_settings.parallels = -200;

        return capabilityHelper
          .validate(bsConfig, { parallels: undefined })
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(error, Constants.validationMessages.INVALID_PARALLELS_CONFIGURATION);
          });
      });

      it("validate parallels present in bsconfig run settings (zero value) when not specified in arguments", () => {
        bsConfig.run_settings.parallels = -200;

        return capabilityHelper
          .validate(bsConfig, { parallels: undefined })
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(error, Constants.validationMessages.INVALID_PARALLELS_CONFIGURATION);
          });
      });

      it("should return true for valid parallels (positive) present in bsconfig if arguments are undefined", () => {
        bsConfig.run_settings.parallels = 10;

        return capabilityHelper
          .validate(bsConfig, { parallels: undefined })
          .then(function (data) {
            chai.assert.deepEqual(data, {});
          });
      });

      it("should return true for valid parallels (-1) present in bsconfig if arguments are undefined", () => {
        bsConfig.run_settings.parallels = -1;

        return capabilityHelper
          .validate(bsConfig, { parallels: undefined })
          .then(function (data) {
            chai.assert.deepEqual(data, {});
          });
      });

      it("should return true for valid parallels (positive) present in arguments if bsconfig parallels are undefined", () => {

        return capabilityHelper
          .validate(bsConfig, { parallels: 200 })
          .then(function (data) {
            chai.assert.deepEqual(data, {});
          });
      });

      it("should return true for valid parallels (-1) present in arguments if bsconfig parallels are undefined", () => {

        return capabilityHelper
          .validate(bsConfig, { parallels: -1 })
          .then(function (data) {
            chai.assert.deepEqual(data, {});
          });
      });

      it("should return true for valid parallels (-1) present in arguments even if bsconfig parallels are not valid", () => {
        bsConfig.run_settings.parallels = "not valid";

        return capabilityHelper
          .validate(bsConfig, { parallels: -1 })
          .then(function (data) {
            chai.assert.deepEqual(data, {});
          });
      });

      it("should return true for valid parallels (-1) present in arguments if bsconfig parallels are also valid", () => {
        bsConfig.run_settings.parallels = "10";

        return capabilityHelper
          .validate(bsConfig, { parallels: -1 })
          .then(function (data) {
            chai.assert.deepEqual(data, {});
          });
      });
    });

    it("validate bsConfig", () => {
      let bsConfig = undefined;
      return capabilityHelper
        .validate(bsConfig, { parallels: undefined })
        .then(function (data) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          chai.assert.equal(error, Constants.validationMessages.EMPTY_BROWSERSTACK_JSON);
        });
    });

    it("validate bsConfig.auth", () => {
      bsConfig = {};
      return capabilityHelper
        .validate(bsConfig, { parallels: undefined })
        .then(function (data) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          chai.assert.equal(
            error,
            Constants.validationMessages.INCORRECT_AUTH_PARAMS
          );
        });
    });

    it("validate default bsConfig.auth", () => {
      bsConfig = {
        auth: {
          username: "<Your BrowserStack username>",
          access_key: "<Your BrowserStack access key>"
        }
      };
      return capabilityHelper
        .validate(bsConfig, { parallels: undefined })
        .then(function (data) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          chai.assert.equal(
            error,
            Constants.validationMessages.INVALID_DEFAULT_AUTH_PARAMS
          );
        });
    });

    it("validate bsConfig.browsers", () => {
      let bsConfig = {
        auth: {},
        browsers: [],
      };
      return capabilityHelper
        .validate(bsConfig, { parallels: undefined })
        .then(function (data) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          chai.assert.equal(
            error,
            Constants.validationMessages.EMPTY_BROWSER_LIST
          );
        });
    });

    it("validate bsConfig.run_settings", () => {
      let bsConfig = {
        auth: {},
        browsers: [
          {
            browser: "chrome",
            os: "Windows 10",
            versions: ["78", "77"],
          },
        ],
      };
      return capabilityHelper
        .validate(bsConfig, { parallels: undefined })
        .then(function (data) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          chai.assert.equal(
            error,
            Constants.validationMessages.EMPTY_RUN_SETTINGS
          );
        });
    });

    it("validate bsConfig.run_settings.cypress_config_file", () => {
      let bsConfig = {
        auth: {},
        browsers: [
          {
            browser: "chrome",
            os: "Windows 10",
            versions: ["78", "77"],
          },
        ],
        run_settings: {},
      };

      return capabilityHelper
        .validate(bsConfig, { parallels: undefined })
        .then(function (data) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          chai.assert.equal(
            error,
            Constants.validationMessages.EMPTY_CYPRESS_CONFIG_FILE
          );
        });
    });

    it("validate bsConfig.run_settings.enforce_settings", () => {
      let bsConfig = {
        auth: {},
        browsers: [
          {
            browser: "chrome",
            os: "Windows 10",
            versions: ["78", "77"],
          },
        ],
        run_settings: {
          cypress_proj_dir: "random path",
          cypressConfigFilePath: "random path",
          cypressProjectDir: "random path",
          cypress_config_filename: "cypress.json",
          spec_timeout: 10,
          cypressTestSuiteType: Constants.CYPRESS_V9_AND_OLDER_TYPE,
          enforce_settings: true
        },
      };

      return capabilityHelper
        .validate(bsConfig, { parallels: undefined })
        .then(function (data) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          chai.assert.equal(
            error,
            Constants.validationMessages.EMPTY_SPECS_IN_BROWSERSTACK_JSON
          );
        });
    });

    it("resolve with proper message", () => {
      let bsConfig = {
        auth: {},
        browsers: [
          {
            browser: "chrome",
            os: "Windows 10",
            versions: ["78", "77"],
          },
        ],
        run_settings: {
          cypress_proj_dir: "random path"
        },
      };
      capabilityHelper
        .validate(bsConfig, { parallels: undefined })
        .then(function (data) {
          chai.assert.equal(data, Constants.validationMessages.VALIDATED);
        })
        .catch((error) => {
          chai.assert.fail("Promise error");
        });
    });
    describe("validate cypress.json", () => {
      beforeEach(() => {
        bsConfig = {
          auth: {},
          browsers: [
            {
              browser: "chrome",
              os: "Windows 10",
              versions: ["78", "77"],
            },
          ],
          run_settings: {
            cypress_proj_dir: "random path",
            cypressConfigFilePath: "random path",
            cypressProjectDir: "random path",
            cypress_config_filename: "cypress.json",
            spec_timeout: 10,
            cypressTestSuiteType: Constants.CYPRESS_V9_AND_OLDER_TYPE
          },
          connection_settings: {local: false}
        };
        loggerWarningSpy = sinon.stub(logger, 'warn');
      });

      afterEach(function() {
        loggerWarningSpy.restore();
      });

      it("validate cypress json is present", () => {
        //Stub for cypress json validation
        sinon.stub(fs, 'existsSync').returns(false);

        return capabilityHelper
          .validate(bsConfig, { parallels: undefined })
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(
              error,
              Constants.validationMessages.INVALID_CYPRESS_CONFIG_FILE
            );
            fs.existsSync.restore();
          });
      });

      it("validate cypress json is valid", () => {
        //Stub for cypress json validation
        sinon.stub(fs, 'existsSync').returns(true);
        sinon.stub(fs, 'readFileSync').returns("{invalid}");

        return capabilityHelper
          .validate(bsConfig, { parallels: undefined })
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(
              error,
              Constants.validationMessages.INVALID_CYPRESS_JSON
            );
            fs.existsSync.restore();
            fs.readFileSync.restore();
          });
      });

      it("validate baseUrl is set to localhost and local is not set to true", () => {
        //Stub for cypress json validation
        sinon.stub(fs, 'existsSync').returns(true);
        sinon.stub(fs, 'readFileSync').returns('{ "baseUrl": "http://localhost:3000"}');

        return capabilityHelper
          .validate(bsConfig, { parallels: undefined })
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(
              error,
              Constants.validationMessages.LOCAL_NOT_SET.replace("<baseUrlValue>", "http://localhost:3000")
            );
            fs.existsSync.restore();
            fs.readFileSync.restore();
          });
      });

      it("validate integrationFolder is set and is accessible from cypress_proj_dir", () => {
        //Stub for cypress json validation
        sinon.stub(fs, 'existsSync').returns(true);
        sinon.stub(fs, 'readFileSync').returns('{ "integrationFolder": "/absolute/path"}');

        return capabilityHelper
          .validate(bsConfig, { parallels: undefined })
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(
              error,
              Constants.validationMessages.INCORRECT_DIRECTORY_STRUCTURE
            );

            fs.existsSync.restore();
            fs.readFileSync.restore();
          });
      });

      it("should warn if port is passed in cypress config file", async () => {
        //Stub for cypress json validation
        sinon.stub(fs, 'existsSync').returns(true);
        sinon.stub(fs, 'readFileSync').returns('{ "port": 23455}');

        await capabilityHelper
          .validate(bsConfig, { parallels: 2 })

        sinon.assert.calledWith(loggerWarningSpy, Constants.userMessages.CYPRESS_PORT_WARNING.replace('<x>', 23455));
        fs.existsSync.restore();
        fs.readFileSync.restore();
      });

      context("cypress config file set to false", () => {
        beforeEach(function() {
          readFileSpy = sinon.stub(fs, 'readFileSync');
          jsonParseSpy = sinon.stub(JSON, 'parse');
        });

        afterEach(function() {
          readFileSpy.restore();
          jsonParseSpy.restore();
        });

        it("does not validate with cypress config filename set to false", () => {
          // sinon.stub(fs, 'existsSync').returns(false);
          bsConfig.run_settings.cypressConfigFilePath = 'false';
          bsConfig.run_settings.cypress_config_filename = 'false';

          return capabilityHelper
            .validate(bsConfig, {})
            .then(function (data) {
              sinon.assert.notCalled(readFileSpy);
              sinon.assert.notCalled(jsonParseSpy);
            })
            .catch((error) => {
              chai.assert.equal(
                error,
                Constants.validationMessages.INCORRECT_DIRECTORY_STRUCTURE
              );
            });
        })
      });
    });
    
    describe("validate ip geolocation", () => {
      beforeEach(() => {
        bsConfig = {
          auth: {},
          browsers: [
            {
              browser: "chrome",
              os: "Windows 10",
              versions: ["78", "77"],
            },
          ],
          run_settings: {
            cypress_proj_dir: "random path",
            cypressConfigFilePath: "random path",
            cypressProjectDir: "random path"
          },
          connection_settings: {}
        };
      });

      it("should throw an error if both local and geolocation are used", () => {
        bsConfig.run_settings.geolocation = "US";
        bsConfig.run_settings.userProvidedGeolocation = true;
        bsConfig.connection_settings.local = true;
        bsConfig.connection_settings.local_identifier = "some text";
  
        return capabilityHelper
          .validate(bsConfig, {})
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(error, Constants.validationMessages.NOT_ALLOWED_GEO_LOCATION_AND_LOCAL_MODE);
          });
      });

      it("should throw an error if incorrect format for geolocation code is used (valid country name but incorrect code)", () => {
        bsConfig.run_settings.geolocation = "USA";
        bsConfig.run_settings.userProvidedGeolocation = true;
  
        return capabilityHelper
          .validate(bsConfig, {})
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(error, Constants.validationMessages.INVALID_GEO_LOCATION);
          });
      });

      it("should throw an error if incorrect format for geolocation code is used (random value)", () => {
        bsConfig.run_settings.geolocation = "RANDOM";
        bsConfig.run_settings.userProvidedGeolocation = true;
  
        return capabilityHelper
          .validate(bsConfig, {})
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(error, Constants.validationMessages.INVALID_GEO_LOCATION);
          });
      });

      it("should throw an error if incorrect format for geolocation code is used (special chars)", () => {
        bsConfig.run_settings.geolocation = "$USA$!&@*)()";
        bsConfig.run_settings.userProvidedGeolocation = true;
  
        return capabilityHelper
          .validate(bsConfig, {})
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(error, Constants.validationMessages.INVALID_GEO_LOCATION);
          });
      });

      it("should throw an error if incorrect format for geolocation code is used (small caps)", () => {
        bsConfig.run_settings.geolocation = "us";
        bsConfig.run_settings.userProvidedGeolocation = true;
  
        return capabilityHelper
          .validate(bsConfig, {})
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(error, Constants.validationMessages.INVALID_GEO_LOCATION);
          });
      });
    });

    describe("validate nodeVersion", () => {
      beforeEach(() => {
        bsConfig = {
          auth: {},
          browsers: [
            {
              browser: "chrome",
              os: "Windows 10",
              versions: ["78", "77"],
            },
          ],
          run_settings: {
            cypress_proj_dir: "random path",
            cypressConfigFilePath: "random path",
            cypressProjectDir: "random path",
            cypress_config_filename: "false"
          },
          connection_settings: {}
        };
        loggerWarningSpy = sinon.stub(logger, 'warn');
      });

      afterEach(function() {
        loggerWarningSpy.restore();
      });

      it("should log a warning if nodeVersion is not in x.x.x format where x is a number", () => {      
  
        return capabilityHelper
          .validate(bsConfig, {})
          .then(function (data) {
            sinon.assert.called(loggerWarningSpy);
          });
      });
    });

    describe("validate interactive caps debugging", () => {
      let loggerWarningSpy;
      beforeEach(() => {
        loggerWarningSpy = sinon.stub(logger, 'warn').returns('You have passed an invalid value to the interactive_debugging capability. Proceeding with the default value (True).');
      });

      afterEach(function() {
        loggerWarningSpy.restore();
      });
      it("show the warning if interactive_debugging passed is a non boolean value", () => {
        let bsConfig = {
          auth: {},
          browsers: [
            {
              browser: "chrome",
              os: "Windows 10",
              versions: ["78", "77"],
            },
          ],
          run_settings: {
            cypress_proj_dir: "random path",
            cypressConfigFilePath: "random path",
            cypressProjectDir: "random path",
            cypress_config_filename: "false",
            interactive_debugging: "abc"
          },
          connection_settings: {}
        }
        return capabilityHelper
          .validate(bsConfig, {})
          .then(function (data) {
            sinon.assert.calledWith(loggerWarningSpy, 'You have passed an invalid value to the interactive_debugging capability. Proceeding with the default value (True).');
          });
      });

      it("show the warning if interactiveDebugging passed is a non boolean value", () => {
        let bsConfig = {
          auth: {},
          browsers: [
            {
              browser: "chrome",
              os: "Windows 10",
              versions: ["78", "77"],
            },
          ],
          run_settings: {
            cypress_proj_dir: "random path",
            cypressConfigFilePath: "random path",
            cypressProjectDir: "random path",
            cypress_config_filename: "false",
            interactiveDebugging: "abc"
          },
          connection_settings: {}
        }
        return capabilityHelper
          .validate(bsConfig, {})
          .then(function (data) {
            sinon.assert.calledWith(loggerWarningSpy, 'You have passed an invalid value to the interactive_debugging capability. Proceeding with the default value (True).');
          });
      });

      it("show the warning if both the interactive caps are non boolean", () => {
        let bsConfig = {
          auth: {},
          browsers: [
            {
              browser: "chrome",
              os: "Windows 10",
              versions: ["78", "77"],
            },
          ],
          run_settings: {
            cypress_proj_dir: "random path",
            cypressConfigFilePath: "random path",
            cypressProjectDir: "random path",
            cypress_config_filename: "false",
            interactiveDebugging: "def",
            interactive_debugging: "abc"
          },
          connection_settings: {}
        }
        return capabilityHelper
          .validate(bsConfig, {})
          .then(function (data) {
            sinon.assert.calledWith(loggerWarningSpy, 'You have passed an invalid value to the interactive_debugging capability. Proceeding with the default value (True).');
          });
      });
    });

    describe("validate home directory", () => {
      beforeEach(() => {
        bsConfig = {
          auth: {},
          browsers: [
            {
              browser: "chrome",
              os: "Windows 10",
              versions: ["78", "77"],
            },
          ],
          run_settings: {
            cypress_proj_dir: "random path",
            cypressConfigFilePath: "random path",
            cypressProjectDir: "random path"
          },
          connection_settings: {local: false}
        };
      });

      it("does not exist", () => {
        bsConfig.run_settings.cypressConfigFilePath = 'false';
        bsConfig.run_settings.cypress_config_filename = 'false';
        bsConfig.run_settings.home_directory = '/some/random';

        sinon.stub(fs, 'existsSync').returns(false);
        fs.existsSync.restore();

        return capabilityHelper
          .validate(bsConfig, {})
          .then(function (data) {
            chai.assert.fail("Promise error");
          })
          .catch((error) => {
            chai.assert.equal(
              error,
              Constants.validationMessages.HOME_DIRECTORY_NOT_FOUND
            );
          });
      });

      it("is not a directory", () => {
        bsConfig.run_settings.cypressConfigFilePath = 'false';
        bsConfig.run_settings.cypress_config_filename = 'false';
        bsConfig.run_settings.home_directory = '/some/random/file.ext';

        sinon.stub(fs, 'existsSync').returns(true);
        sinon.stub(fs, 'statSync').returns({ isDirectory: () => false });
        
        return capabilityHelper
        .validate(bsConfig, {})
        .then(function (data) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          chai.assert.equal(
            error,
            Constants.validationMessages.HOME_DIRECTORY_NOT_A_DIRECTORY
            );
            fs.existsSync.restore();
            fs.statSync.restore();
          });
      });

      it("does not contain cypressConfigFilePath", () => {
        bsConfig.run_settings.cypressConfigFilePath = 'false';
        bsConfig.run_settings.cypress_config_filename = 'false';
        bsConfig.run_settings.home_directory = '/some/random';

        sinon.stub(fs, 'existsSync').returns(true);
        sinon.stub(fs, 'statSync').returns({ isDirectory: () => true });
        
        return capabilityHelper
        .validate(bsConfig, {})
        .then(function (data) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          chai.assert.equal(
            error,
            Constants.validationMessages.CYPRESS_CONFIG_FILE_NOT_PART_OF_HOME_DIRECTORY
            );
            fs.existsSync.restore();
            fs.statSync.restore();
          });
      });

      it("does not contain cypressConfigFilePath with special chars", () => {
        bsConfig.run_settings.cypressConfigFilePath = 'false';
        bsConfig.run_settings.cypress_config_filename = 'false';
        bsConfig.run_settings.home_directory = '/$some!@#$%^&*()_+=-[]{};:<>?\'\\\//random';

        sinon.stub(fs, 'existsSync').returns(true);
        sinon.stub(fs, 'statSync').returns({ isDirectory: () => true });
        
        return capabilityHelper
        .validate(bsConfig, {})
        .then(function (data) {
          chai.assert.fail("Promise error");
        })
        .catch((error) => {
          chai.assert.equal(
            error,
            Constants.validationMessages.CYPRESS_CONFIG_FILE_NOT_PART_OF_HOME_DIRECTORY
            );
            fs.existsSync.restore();
            fs.statSync.restore();
          });
      });
    });
  });

  describe("getAccessibilityPlatforms", () => {
    let warnStub;

    const config = (runSettings, browsers) => ({
      run_settings: runSettings,
      browsers: browsers || [{ browser: "chrome", os: "Windows 10", versions: ["latest"] }],
    });

    beforeEach(() => {
      warnStub = sinon.stub(logger, "warn");
    });

    afterEach(() => {
      warnStub.restore();
    });

    it("disables accessibility when headless is unset", () => {
      const platforms = capabilityHelper.getAccessibilityPlatforms(config({ accessibility: true }));
      chai.assert.deepEqual(platforms, [false]);
      sinon.assert.calledOnce(warnStub);
      chai.assert.include(warnStub.firstCall.args[0], "Accessibility Automation has been disabled for Windows 10-chrome");
      chai.assert.include(warnStub.firstCall.args[0], '"headless": false');
      chai.assert.include(warnStub.firstCall.args[0], "--headed");
    });

    it("disables accessibility when headless is true", () => {
      chai.assert.deepEqual(capabilityHelper.getAccessibilityPlatforms(config({ accessibility: true, headless: true })), [false]);
      chai.assert.deepEqual(capabilityHelper.getAccessibilityPlatforms(config({ accessibility: true, headless: "true" })), [false]);
      sinon.assert.calledTwice(warnStub);
    });

    it("keeps accessibility when headless is false", () => {
      chai.assert.deepEqual(capabilityHelper.getAccessibilityPlatforms(config({ accessibility: true, headless: false })), [true]);
      chai.assert.deepEqual(capabilityHelper.getAccessibilityPlatforms(config({ accessibility: "true", headless: "false" })), [true]);
      sinon.assert.notCalled(warnStub);
    });

    it("keeps accessibility when --headed has set headless to false", () => {
      const bsConfig = config({ accessibility: true });
      require("../../../../bin/helpers/utils").setHeaded(bsConfig, { headed: true });
      chai.assert.deepEqual(capabilityHelper.getAccessibilityPlatforms(bsConfig), [true]);
      sinon.assert.notCalled(warnStub);
    });

    it("disables accessibility for non-Chrome browsers", () => {
      const platforms = capabilityHelper.getAccessibilityPlatforms(config({ accessibility: true, headless: false }, [
        { browser: "firefox", os: "Windows 10", versions: ["latest"] },
        { browser: "edge", os: "OS X Monterey", versions: ["latest"] },
      ]));
      chai.assert.deepEqual(platforms, [false, false]);
      sinon.assert.calledTwice(warnStub);
      chai.assert.include(warnStub.firstCall.args[0], "disabled for Windows 10-firefox");
      chai.assert.include(warnStub.firstCall.args[0], "only on Chrome browsers");
    });

    it("does not warn for an unflagged browser when accessibility is requested per browser", () => {
      const platforms = capabilityHelper.getAccessibilityPlatforms(config({ headless: false }, [
        { browser: "chrome", os: "Windows 10", versions: ["latest"], accessibility: true },
        { browser: "firefox", os: "Windows 10", versions: ["latest"] },
      ]));
      chai.assert.deepEqual(platforms, [true, false]);
      sinon.assert.notCalled(warnStub);
    });

    it("disables and warns for every platform when none can scan", () => {
      const platforms = capabilityHelper.getAccessibilityPlatforms(config({ accessibility: true, headless: false }, [
        { browser: "firefox", os: "Windows 10", versions: ["latest"] },
        { browser: "edge", os: "Windows 11", versions: ["latest"] },
        { browser: "chrome", os: "Windows 11", versions: ["90"] },
      ]));
      chai.assert.deepEqual(platforms, [false, false, false]);
      sinon.assert.calledThrice(warnStub);
      chai.assert.include(warnStub.getCall(0).args[0], "disabled for Windows 10-firefox");
      chai.assert.include(warnStub.getCall(1).args[0], "disabled for Windows 11-edge");
      chai.assert.include(warnStub.getCall(2).args[0], "greater than 94");
    });

    it("disables accessibility for Chrome 94 and below", () => {
      const platforms = capabilityHelper.getAccessibilityPlatforms(config({ accessibility: true, headless: false }, [
        { browser: "chrome", os: "Windows 10", versions: ["94", 90, "95", "latest-1"] },
      ]));
      chai.assert.deepEqual(platforms, [false, false, true, true]);
      sinon.assert.calledTwice(warnStub);
      chai.assert.include(warnStub.firstCall.args[0], "greater than 94");
    });

    it("disables only the unsupported platforms when platforms are mixed", () => {
      const platforms = capabilityHelper.getAccessibilityPlatforms(config({ accessibility: true, headless: false }, [
        { browser: "chrome", os: "Windows 10", versions: ["latest", "93"] },
        { browser: "firefox", os: "Windows 10", versions: ["latest"] },
      ]));
      chai.assert.deepEqual(platforms, [true, false, false]);
      sinon.assert.calledTwice(warnStub);
    });

    it("does not warn for platforms that already have accessibility off", () => {
      chai.assert.deepEqual(capabilityHelper.getAccessibilityPlatforms(config({ headless: true })), [false]);
      chai.assert.deepEqual(capabilityHelper.getAccessibilityPlatforms(config({ accessibility: false }, [
        { browser: "firefox", os: "Windows 10", versions: ["latest"] },
      ])), [false]);
      sinon.assert.notCalled(warnStub);
    });

    it("lets per-browser accessibility override the root-level setting", () => {
      const browsers = [
        { browser: "chrome", os: "Windows 10", versions: ["latest"], accessibility: false },
        { browser: "chrome", os: "OS X Monterey", versions: ["latest"], accessibility: true },
      ];
      chai.assert.deepEqual(capabilityHelper.getAccessibilityPlatforms(config({ accessibility: true, headless: false }, browsers)), [false, true]);
      chai.assert.deepEqual(capabilityHelper.getAccessibilityPlatforms(config({ headless: "false" }, browsers)), [false, true]);
      chai.assert.deepEqual(capabilityHelper.getAccessibilityPlatforms(config({ headless: true }, browsers)), [false, false]);
      sinon.assert.calledOnce(warnStub);
      chai.assert.include(warnStub.firstCall.args[0], "disabled for OS X Monterey-chrome");
    });

    it("does not warn when called with logWarnings false", () => {
      chai.assert.deepEqual(capabilityHelper.getAccessibilityPlatforms(config({ accessibility: true }), false), [false]);
      sinon.assert.notCalled(warnStub);
    });

    it("sends the resolved platforms in caps without repeating the warnings", () => {
      const original = process.env.BROWSERSTACK_TEST_ACCESSIBILITY;
      process.env.BROWSERSTACK_TEST_ACCESSIBILITY = "true";
      const bsConfig = {
        auth: { username: "random", access_key: "random" },
        browsers: [
          { browser: "chrome", os: "Windows 10", versions: ["latest"] },
          { browser: "firefox", os: "Windows 10", versions: ["latest"] },
        ],
        run_settings: { headless: false },
      };
      return capabilityHelper.caps(bsConfig, { zip_url: "bs://<random_id>" }).then((data) => {
        chai.assert.deepEqual(JSON.parse(JSON.parse(data).run_settings).accessibilityPlatforms, [true, false]);
        sinon.assert.notCalled(warnStub);
      }).finally(() => {
        if (original === undefined) delete process.env.BROWSERSTACK_TEST_ACCESSIBILITY;
        else process.env.BROWSERSTACK_TEST_ACCESSIBILITY = original;
      });
    });
  });
});
