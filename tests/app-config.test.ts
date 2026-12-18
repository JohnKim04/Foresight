import assert from "node:assert/strict";
import test from "node:test";
import type { ConfigContext } from "expo/config";
import createAppConfig from "../app.config";

const context = { config: {} } as ConfigContext;

test("isolates testing and production app identities", () => {
  const originalVariant = process.env.APP_VARIANT;

  try {
    process.env.APP_VARIANT = "testing";
    const testing = createAppConfig(context);
    assert.equal(testing.name, "Foresight QA");
    assert.equal(testing.scheme, "foresight-qa");
    assert.equal(testing.ios?.bundleIdentifier, "com.foresight.journal.testing");
    assert.equal(testing.android?.package, "com.foresight.journal.testing");

    process.env.APP_VARIANT = "production";
    const production = createAppConfig(context);
    assert.equal(production.name, "Foresight");
    assert.equal(production.scheme, "foresight");
    assert.equal(production.ios?.bundleIdentifier, "com.foresight.journal");
    assert.equal(production.android?.package, "com.foresight.journal");
  } finally {
    if (originalVariant === undefined) delete process.env.APP_VARIANT;
    else process.env.APP_VARIANT = originalVariant;
  }
});
