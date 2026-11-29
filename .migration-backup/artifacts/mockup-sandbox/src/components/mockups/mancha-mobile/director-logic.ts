export const CONTINUITY_CONTRACT = [
  "螺丝已摆脱链条",
  "螺丝正面对林见星",
  "蓝色主眼已经亮起",
] as const;

export const DIRECTOR_CANDIDATES = [
  {
    id: "A",
    image: "/__mockup/images/sh003-first-v03.png",
    sha256: "adba2576df9ee59010110c23ef8092f5cfabe3719c6dee6b2611701def583b0b",
    label: "链条仍在，主眼未亮",
    correct: false,
  },
  {
    id: "B",
    image: "/__mockup/images/sh003-first-v02.png",
    sha256: "ea224f0b378a7838b268704cd57b90f50ecff67ced828a4b2f935b2611b5f312",
    label: "已脱困，蓝色主眼亮起",
    correct: true,
  },
  {
    id: "C",
    image: "/__mockup/images/sh003-last-v03.png",
    sha256: "58def3f3d5a6ad31dfa24e109d5329cbd54d2b75131de1b930ca355835dbf5e5",
    label: "链条未解除，动作方向不符",
    correct: false,
  },
] as const;

export const DIRECTOR_CORRECT_ANSWER = "B";
