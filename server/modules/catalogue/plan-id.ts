/** Public plan id, used in links and by the mobile app: "esim-339-1024mb-7d". */
export const planSlug = (code: string) => `esim-${code}`;
export const PLAN_ID_PATTERN = /^esim-\d+-(?:\d+mb|unlimited)-(?:\d+d|noexpiry)(?:-\d+v\d+s)?$/;
