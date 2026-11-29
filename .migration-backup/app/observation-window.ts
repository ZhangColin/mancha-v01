export type ObservationWindow = {
  renderMode: "object-cover" | "background-crop";
  objectPosition?: string;
  backgroundSize?: string;
  backgroundPosition?: string;
};

export const OBSERVATION_WINDOWS: Record<string, ObservationWindow> = {
  "sh001-r01": {
    renderMode: "object-cover",
    objectPosition: "50% 48%",
  },
  "sh001-r02": {
    renderMode: "object-cover",
    objectPosition: "50% 20%",
  },
  "sh001-r03": {
    renderMode: "object-cover",
    objectPosition: "50% 78%",
  },
  "sh003-r02": {
    renderMode: "object-cover",
    objectPosition: "50% 46%",
  },
  "sh003-r03": {
    renderMode: "object-cover",
    objectPosition: "50% 70%",
  },
  "sh005-r01": {
    renderMode: "background-crop",
    backgroundSize: "200% auto",
    backgroundPosition: "0% 0%",
  },
  "sh005-r02": {
    renderMode: "background-crop",
    backgroundSize: "200% auto",
    backgroundPosition: "100% 0%",
  },
};
