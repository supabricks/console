import type { Preview } from "@storybook/react-vite";
import { themeStore } from "../src/lib/theme";
import "./catalogue.css";

// Every story can be shown in both themes. The theme is set through the
// console's theme store, which puts the class "dark" on <html>, so a
// component that reads the theme (the toasts do) agrees with the page.
const preview: Preview = {
  globalTypes: {
    theme: {
      description: "Theme",
      toolbar: {
        title: "Theme",
        icon: "mirror",
        items: [
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: "light" },
  decorators: [
    (Story, context) => {
      themeStore.setChoice(context.globals["theme"] === "dark" ? "dark" : "light");
      return <Story />;
    },
  ],
  parameters: { layout: "padded" },
};

export default preview;
