// Reference inputs transcribed from the original documents. See docs/model.md.
export const sapp = {
  peakMw: 1693,
  importsMw: 150,
  period: "August 2026",
  collectedAt: "2026-12-12T17:31:39Z",
  url: "https://sapp.co.zw/sites/default/files/R08-SAPP%20MONTHLY%20REPORT%20AUGUST%202026.pdf#page=5",
} as const;

export const peakHoursUrl =
  "https://www.zetdc.co.zw/?ufaq=why-do-we-shed-during-the-times-when-we-need-electricity-most-not-at-other-times-of-the-day";

export const profileUrl =
  "https://www.idbz.co.zw/sites/default/files/IDBZ-ZPC-PROSPECTUS-20112014.pdf#page=40";

export const allocation = {
  year: 2027,
  bcm: 23,
  previousBcm: 36,
  meetingDate: "2026-12-04",
  collectedAt: "2026-12-12T17:31:37Z",
  url: "https://zambezira.org/sites/default/files/COMMUNIQU%C3%89_44TH%20ZRA%20COM%20MEETING_4%20DEC%202026.pdf#page=2",
} as const;

export const hydrology = {
  // Jan–Dec reservoir-wide inflow, including the lower catchment, in billion m³.
  dryBcm: [4.70, 1.95, 2.02, 1.79, 2.19, 2.19, 1.33, 0.96, 0.69, 0.52, 0.74, 1.08],
  wetBcm: [6.33, 6.78, 6.95, 5.25, 6.39, 5.44, 2.76, 1.43, 0.96, 0.76, 0.82, 2.30],
  dryUrl: "https://www.zambezira.org/sites/default/files/ZAMBEZI%20RIVER%20AUTHORITY%202024%20ANNUAL%20REPORT_FINAL.pdf#page=41",
  wetUrl: "https://www.zambezira.org/sites/default/files/ZAMBEZI%20RIVER%20AUTHORITY%202023%20ANNUAL%20REPORT_24%20June%202024.pdf#page=37",
  capacityBcm: 64.8,
  capacityUrl: "https://www.zambezira.org/file/3657/download?token=D-IbDAa6#page=12",
  annualEvaporationBcm: 9,
} as const;
