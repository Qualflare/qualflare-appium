// No Qualflare service on purpose: since @qualflare/webdriverio 0.2.0 the
// workers derive one run id from the launcher, and this run proves that on a
// real Appium session every week (the verifier asserts one runId).
//
// The dogfood run: @qualflare/appium reports on a REAL Appium session -- the
// XCUITest driver driving mobile Safari on an iOS simulator -- loaded by name
// from built dist/, exactly as a user configures it. Two spec files, so two
// workers that must agree on one runId.
//
// The simulator is chosen by the workflow (whatever iPhone the runner has) and
// passed in through SIM_UDID / SIM_NAME / SIM_VERSION. Locally, set those to a
// booted simulator: `xcrun simctl list devices booted`. The run is headless, so
// the driver quits the Simulator app if it is open, with every window in it.
//
// NO failing tests, by construction: this run is uploaded, so red has to mean a
// real regression rather than fixture noise.
for (const name of ['SIM_UDID', 'SIM_NAME', 'SIM_VERSION']) {
  if (!process.env[name]) {
    throw new Error(`${name} is not set; see the comment at the top of e2e/wdio.conf.mjs`);
  }
}

export const config = {
  runner: 'local',
  specs: ['./specs/**/*.e2e.mjs'],
  // One simulator, so one session at a time; the spec files still run in
  // separate workers, one after the other.
  maxInstances: 1,
  capabilities: [
    {
      platformName: 'iOS',
      browserName: 'Safari',
      'appium:automationName': 'XCUITest',
      'appium:udid': process.env.SIM_UDID,
      'appium:deviceName': process.env.SIM_NAME,
      'appium:platformVersion': process.env.SIM_VERSION,
      // The workflow boots the simulator without a window and waits for it. By
      // default the driver wants a window, so it shut that simulator down and
      // booted it again. In four trial runs on 2026-12-24 that took about 100
      // seconds in two and passed the driver's 2-minute limit in the other two.
      'appium:isHeadless': true,
      // The driver's reset begins with stopping Safari, and in the same four
      // runs that call hung for 5 to 8 minutes. It comes before the driver reads
      // isHeadless, so that setting cannot prevent it, although none of seven
      // headless runs without noReset hung.
      // noReset also leaves Safari running between the two spec files. The
      // second starts on whatever the first left, so each test opens its own
      // page.
      'appium:noReset': true,
      // Building and launching WebDriverAgent on a cold runner takes minutes.
      'appium:wdaLaunchTimeout': 600000,
      // Xcode's output goes into Appium's log. On 2026-12-30 WebDriverAgent took
      // ten minutes to answer, and the log could not say whether Xcode was still
      // building it or already launching it.
      'appium:showXcodeLog': true,
      'appium:newCommandTimeout': 600,
      // How long the driver waits for Safari's web inspector to list the page.
      // Its default is 5 seconds. On 2026-10-26 a cold runner needed more and
      // the first worker never got a session: "The remote debugger did not
      // return any connected web applications".
      'appium:webviewConnectTimeout': 30000,
    },
  ],
  logLevel: 'error',
  framework: 'mocha',
  mochaOpts: { timeout: 600000 },
  connectionRetryTimeout: 600000,
  connectionRetryCount: 1,
  // @wdio/appium-service starts the Appium server for the run and stops it after.
  // appiumStartTimeout: the service waits 30 seconds by default. On 2026-10-12
  // a cold runner took longer; the service gave up, the run carried on, and it
  // passed only because Appium was up before the first worker asked.
  // logPath: Appium's log goes to e2e/wdio-appium.log, which the workflow keeps
  // for every run. Without it nothing keeps Appium's output.
  // logTimestamp: without times the log cannot show where a slow start waited.
  services: [
    [
      'appium',
      {
        command: 'appium',
        appiumStartTimeout: 120000,
        logPath: './',
        args: { port: 4723, logTimestamp: true },
      },
    ],
  ],
  port: 4723,
  reporters: ['spec', ['@qualflare/appium', { resultsDir: '../e2e-results', environment: 'production' }]],
};
