import type { WidgetTaskHandler } from "react-native-android-widget";
import { QuickAddWidget } from "./widgets/QuickAddWidget";

export const widgetTaskHandler: WidgetTaskHandler = async (props) => {
  switch (props.widgetAction) {
    case "WIDGET_ADDED":
    case "WIDGET_UPDATE":
    case "WIDGET_RESIZED":
      props.renderWidget({
        light: <QuickAddWidget theme="light" />,
        dark: <QuickAddWidget theme="dark" />,
      });
      break;
    case "WIDGET_DELETED":
    case "WIDGET_CLICK":
      // OPEN_URI click actions are handled natively by the library before this
      // handler runs; nothing to do here.
      break;
    default:
      break;
  }
};
