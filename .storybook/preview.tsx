import type { Preview } from "@storybook/react-vite";
import "./catalogue.css";

// Every story can be shown in both themes. The theme is the class "dark" on
// <html>, as in the console.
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
      document.documentElement.classList.toggle(
        "dark",
        context.globals["theme"] === "dark",
      );
      return <Story />;
    },
  ],
  parameters: { layout: "padded" },
};

export default preview;
