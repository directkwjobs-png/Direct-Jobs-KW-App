export type AppAlertVariant =
  | "error"
  | "warning"
  | "success"
  | "info"
  | "destructive";

export type AppAlertButtonStyle = "default" | "cancel" | "destructive";

export type AppAlertButton = {
  text?: string;
  onPress?: () => void;
  style?: AppAlertButtonStyle;
  isPreferred?: boolean;
};

export type AppAlertOptions = {
  cancelable?: boolean;
  onDismiss?: () => void;
  userInterfaceStyle?: "light" | "dark";
};

export type AppAlertPayload = {
  id: string;
  title: string;
  message?: string;
  buttons: AppAlertButton[];
  options?: AppAlertOptions;
  variant?: AppAlertVariant;
  timestamp: number;
};

