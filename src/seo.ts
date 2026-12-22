import { github, linkedin, type Project, projects } from "./projects.ts";

type Details = {
  topic: string;
  description: string;
  languages: string[];
  art: string;
};
export const details: Record<Project["repo"], Details> = {
  SiliconRandom: {
    topic: "Hardware Randomness on the JVM",
    description:
      "SiliconRandom gives Java and Kotlin applications access to CPU random-number instructions, OS services and the JDK, with per-request source reporting.",
    languages: ["Java", "Kotlin", "C"],
    art: "a cyan microchip with five dice pips",
  },
  RasterRank: {
    topic: "Lossless Image Optimization",
    description:
      "RasterRank is a TypeScript and C++ library that verifies lossless WebP, AVIF, JPEG XL and PNG encodings, then ranks them by file size.",
    languages: ["TypeScript", "C++"],
    art: "a gold landscape illustration breaking into pixels",
  },
  "APK-Shelf": {
    topic: "Android Package Manager",
    description:
      "APK Shelf manages device-specific Android releases on Windows, macOS, and Linux with a Kotlin desktop client, a CLI, and a shared SQLite catalog.",
    languages: ["Kotlin", "SQL"],
    art: "the desktop library showing two Android release variants",
  },
  "Event-Library": {
    topic: "Kotlin JVM Event Bus",
    description:
      "A Kotlin event bus for Java and Kotlin with cached handler dispatch, JMH benchmarks, and an IntelliJ IDEA plugin for signature checks.",
    languages: ["Kotlin"],
    art: "a central event connected to six listeners",
  },
  "embedded-postgres": {
    topic: "Java PostgreSQL Library",
    description:
      "Nikan Radan’s fork of Zonky’s Embedded Postgres library adds reference-counted server reuse, cleanup, and configurable shutdown policies for Java tests.",
    languages: ["Java"],
    art: "a blue database illustration",
  },
  "lwjgl3-gradle-plugin": {
    topic: "Native Dependency Resolution",
    description:
      "A Kotlin Gradle plugin resolves LWJGL bindings and native libraries with a generated catalog of 51 modules, 21 versions, and 11 native classifiers.",
    languages: ["Kotlin"],
    art: "an orange wireframe cube",
  },
  "Car-Shop": {
    topic: "Spring Boot Inventory System",
    description:
      "A Java inventory application for automotive parts, product assembly, and sales built with Spring Boot, JPA, PostgreSQL, Thymeleaf, and TypeScript.",
    languages: ["Java", "TypeScript", "SQL"],
    art: "a car inside a red gear",
  },
  dotenv: {
    topic: "Gradle Environment Plugin",
    description:
      "A Gradle plugin for reading .env values through lazy providers in Kotlin settings and build scripts, with interpolation and configuration cache tests.",
    languages: ["Kotlin"],
    art: "a green terminal prompt",
  },
  properties: {
    topic: "Gradle Configuration Plugin",
    description:
      "A Gradle plugin that reads named Java properties files through lazy providers while preserving Java’s handling of duplicate keys and escape sequences.",
    languages: ["Kotlin"],
    art: "a purple configuration file",
  },
};

export function pageInfo(origin: URL, project?: Project, resume = false) {
  const root = origin.href;
  const route = (p: Project) =>
    new URL("projects/" + p.repo.toLowerCase() + "/", origin).href;
  const url = project ? route(project) : resume ? new URL("resume/", origin).href : root;
  const info = project && details[project.repo];
  const title = project && info
    ? project.name + (project.icon === "cube" ? "" : " — " + info.topic) +
      " | Nikan Radan"
    : resume ? "Nikan Radan — Software Engineer Résumé" : "Nikan Radan — Software Engineer";
  const description = resume
    ? "View Nikan Radan’s software engineering résumé, including Java and Kotlin projects, technical skills, education and certifications, or download the one-page PDF."
    : info?.description ??
    "Nikan Radan is a software engineer in Rodeo, California, building Kotlin and Java developer tools, backend systems, and cross-platform applications.";
  const image = new URL(
    "social/" + (project?.repo.toLowerCase() ?? (resume ? "resume" : "home")) + ".png",
    origin,
  ).href;
  const alt = project && info
    ? project.name + " by Nikan Radan with " + info.art + ". " +
      project.tags.join(", ") + "."
    : "Nikan Radan, Software Engineer. Kotlin and Java developer tools, backend systems, and desktop applications against a mountain sunset.";
  const owner = { "@id": root + "#nikan" };
  const website = { "@id": root + "#website" };
  const web = {
    "@type": "WebSite",
    ...website,
    name: "Nikan Radan",
    url: root,
    author: owner,
    inLanguage: "en-US",
  };
  const person = {
    "@type": "Person",
    ...owner,
    name: "Nikan Radan",
    jobTitle: "Software Engineer",
    url: root,
    sameAs: [github, linkedin],
    knowsAbout: [
      "Kotlin",
      "Java",
      "TypeScript",
      "C",
      "C++",
      "PostgreSQL",
      "Spring Boot",
      "Gradle",
      "JVM development",
      "Developer tools",
    ],
    alumniOf: [
      "Western Governors University",
      "Louisiana State University Shreveport",
    ].map((name) => ({ "@type": "CollegeOrUniversity", name })),
    hasCredential: [
      "Bachelor of Science in Computer Science",
      "Master of Science in Computer Science, Artificial Intelligence and Machine Learning",
      "MBA, Data Analytics",
      "AWS Certified Machine Learning – Specialty",
      "ITIL 4 Foundation",
      "Linux Essentials",
    ].map((name, i) => ({
      "@type": "EducationalOccupationalCredential",
      name,
      credentialCategory: i < 3 ? "Degree" : "Certification",
    })),
  };
  const page = {
    "@id": url + "#page",
    url,
    name: title,
    description,
    isPartOf: website,
    inLanguage: "en-US",
    author: owner,
    image,
  };
  const graph: object[] = [web, person];
  if (project && info) {
    const source = { "@id": url + "#source" };
    const crumb = { "@id": url + "#breadcrumbs" };
    const fork = project.repo === "embedded-postgres";
    const app = project.type === "Applications";
    const appId = { "@id": url + "#app" };
    graph.push(
      { "@type": "WebPage", ...page, mainEntity: source, breadcrumb: crumb },
      {
        "@type": "BreadcrumbList",
        ...crumb,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Nikan Radan", item: root },
          { "@type": "ListItem", position: 2, name: project.name, item: url },
        ],
      },
      {
        "@type": "SoftwareSourceCode",
        ...source,
        name: project.name,
        url,
        description,
        programmingLanguage: info.languages,
        codeRepository: github + "/" + project.repo,
        ...(fork
          ? {
            contributor: owner,
            isBasedOn: "https://github.com/zonkyio/embedded-postgres",
          }
          : { author: owner }),
        ...(app && { targetProduct: appId }),
      },
    );
    if (app) {
      graph.push({
        "@type": "SoftwareApplication",
        ...appId,
        name: project.name,
        url,
        description,
        author: owner,
        applicationCategory: project.icon === "layers"
          ? "UtilitiesApplication"
          : "BusinessApplication",
        ...(project.icon === "layers" &&
          {
            operatingSystem: ["Windows", "macOS", "Linux"],
            screenshot: new URL("apk-shelf/shelf.png", origin).href,
          }),
      });
    }
  } else {
    graph.push({
      "@type": "ProfilePage",
      ...page,
      mainEntity: owner,
      hasPart: resume ? undefined : projects.map((p) => ({
        "@type": "WebPage",
        url: route(p),
        name: p.name,
      })),
    });
  }
  return {
    title,
    description,
    image,
    alt,
    url,
    schema: { "@context": "https://schema.org", "@graph": graph },
  };
}
