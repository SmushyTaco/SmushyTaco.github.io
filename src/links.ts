import { resumeFilename } from "./resume-file.ts";

const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const offline = import.meta.env.PUBLIC_OFFLINE === "1";
export const asset = (name: string) => base + "/" + name;
export const homeHref = offline ? "?" : asset("");
export const resumeHref = asset("resume/");
export const resumePdf = asset(resumeFilename);
export const projectHref = (repo: string) =>
  offline
    ? "?project=" + repo.toLowerCase()
    : asset("projects/" + repo.toLowerCase() + "/");
