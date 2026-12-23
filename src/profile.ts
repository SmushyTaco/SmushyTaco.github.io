export const site = "https://nikanradan.com";
export const education = [
  {
    degree: "Master of Business Administration (MBA), Data Analytics",
    short: "MBA, Data Analytics",
    school: "Louisiana State University Shreveport",
    date: "December 2026",
    gpa: "4.0",
  },
  {
    degree: "Master of Science in Computer Science",
    short: "M.S. in Computer Science",
    specialization: "Artificial Intelligence and Machine Learning",
    school: "Western Governors University",
    date: "March 2026",
  },
  {
    degree: "Bachelor of Science in Computer Science",
    short: "B.S. in Computer Science",
    school: "Western Governors University",
    date: "April 2025",
  },
];

// Keep the compact labels for the homepage and search index.
export const degrees = education.map(({ short, school, date, gpa, specialization }) => {
  const when = date.slice(0, 3) + date.slice(-5) + (gpa ? " · " + gpa + " GPA" : "");
  return specialization ? [short, school, when, specialization] : [short, school, when];
});

export const certifications = [
  "AWS Certified Machine Learning – Specialty",
  "ITIL 4 Foundation",
  "LPI Linux Essentials",
];

export const biography = [
  "I like working on the details that make software easier to use. Sometimes that means helping a developer catch a mistake in their editor. Other times it means making sure a paused download can pick up where it left off.",
  "Most of my work is on the JVM. My graduate studies also took me into machine learning and data analytics.",
];
