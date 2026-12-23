import { project, type Selection } from "../../src/resume.ts";

// These selections are tracked. Only the local "resumes" task loads them.
export default {
  "Backend-Engineer": {
    role: "Backend Software Engineer",
    summary: "Backend software engineer working in Java, Kotlin and SQL. Built a Spring Boot inventory application and extended a PostgreSQL testing library to reuse database servers while keeping test data isolated.",
    skills: {
      Languages: "Java, Kotlin, SQL, TypeScript, Bash",
      "Backend and data": "Spring Boot, Spring MVC, Spring Data JPA, JDBC, jOOQ, PostgreSQL, SQLite",
      "Testing and delivery": "JUnit, Mockito, JMH, Gradle, Maven Central, Git, GitHub Actions, CI/CD, Linux",
    },
    projects: [
      project("Car-Shop", "model", "transaction", "stock", "startup", "tests"),
      project("embedded-postgres", "reuse", "lifecycle", "errors", "tests"),
      project("Event-Library", "bus", "routing", "jmh"),
      project("SiliconRandom", "native", "recovery", "tracing"),
    ],
  },
  "Java-Kotlin-Engineer": {
    role: "Java and Kotlin Software Engineer",
    summary: "Java and Kotlin engineer focused on JVM libraries, API design and performance. Published libraries on Maven Central and built an IntelliJ IDEA plugin that catches invalid event handlers before runtime.",
    skills: {
      Languages: "Java 25, Kotlin, C, SQL, Bash",
      JVM: "Spring Boot, Spring Data JPA, JDBC, PostgreSQL, GraalVM, Java Flight Recorder, Caffeine",
      "Tools and testing": "Gradle, TestKit, Maven Resolver, IntelliJ Platform, JUnit, Mockito, JMH, GitHub Actions",
    },
    projects: [
      project("SiliconRandom", "native", "api", "recovery", "tracing", "ci"),
      project("Event-Library", "bus", "invoke", "jmh", "idea"),
      project("embedded-postgres", "reuse", "lifecycle", "tests"),
      project("lwjgl3-gradle-plugin", "dsl", "catalog", "tests"),
    ],
  },
  "Systems-Software-Engineer": {
    role: "Systems Software Engineer",
    summary: "Software engineer focused on native interoperability, concurrency and performance. Built a Java library for CPU random number instructions and a TypeScript and C++ image optimizer for Windows, macOS and Linux.",
    skills: {
      Languages: "C, C++, Java, Kotlin, TypeScript, SQL, Bash, PowerShell",
      Platforms: "Linux, Windows, macOS, FreeBSD, x86-64, ARM64, JVM, GraalVM Native Image, Node.js",
      "Tools and testing": "CMake, LLVM, Gradle, GitHub Actions, Git, JUnit, JMH, Java Flight Recorder",
    },
    projects: [
      project("SiliconRandom", "native", "probe", "recovery", "tracing", "ci"),
      project("RasterRank", "core", "precision", "jpeg", "result"),
      project("embedded-postgres", "reuse", "cleanup", "errors"),
      project("Event-Library", "bus", "invoke", "jmh"),
    ],
  },
  "Developer-Tools-Engineer": {
    role: "Developer Tools Engineer",
    summary: "Developer tools engineer building IDE plugins, build integrations and command-line applications. Published tools on JetBrains Marketplace, the Gradle Plugin Portal, npm and Maven Central.",
    skills: {
      Languages: "Kotlin, Java, TypeScript, C++, SQL, Bash, PowerShell",
      Platforms: "IntelliJ Platform, Gradle Kotlin DSL, Maven Resolver, Node.js, Deno, Astro, Vite, JavaFX",
      "Testing and delivery": "Git, GitHub Actions, CI/CD, CMake, JUnit, Gradle TestKit, JMH, npm",
    },
    projects: [
      project("Event-Library", "bus", "idea", "uast", "jmh"),
      project("RasterRank", "core", "plugins", "cache", "packaging", "result"),
      project("lwjgl3-gradle-plugin", "dsl", "catalog", "tests"),
      project("APK-Shelf", "catalog", "cli", "ship"),
    ],
  },
} satisfies Record<string, Selection>;
