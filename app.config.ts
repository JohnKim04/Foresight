import type { ConfigContext, ExpoConfig } from "expo/config";

export default ({ config }: ConfigContext): ExpoConfig => {
  const isTesting = process.env.APP_VARIANT === "testing";

  return {
    ...config,
    name: isTesting ? "Foresight QA" : "Foresight",
    slug: "foresight",
    version: "0.1.0",
    description: "A journal that connects life logs with later outcomes.",
    orientation: "portrait",
    userInterfaceStyle: "light",
    scheme: isTesting ? "foresight-qa" : "foresight",
    ios: {
      supportsTablet: true,
      bundleIdentifier: isTesting ? "com.foresight.journal.testing" : "com.foresight.journal",
      config: {
        usesNonExemptEncryption: false,
      },
    },
    android: {
      package: isTesting ? "com.foresight.journal.testing" : "com.foresight.journal",
    },
    plugins: ["@react-native-community/datetimepicker", "expo-status-bar"],
  };
};
