// Keep versioned and abbreviated stack labels together in the project filter.
const aliases = new Map([
  ["Java 25", "Java"],
  ["JUnit 6", "JUnit"],
  ["Gradle TestKit", "TestKit"],
  ["IntelliJ Platform", "IntelliJ"],
]);

export function technologyName(label: string) {
  return aliases.get(label) ?? label;
}
