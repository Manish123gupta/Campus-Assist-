import { SuggestedTopic } from "@/types/chat";

/**
 * Exact welcome message shown on the CampusAssist welcome screen.
 */
export const WELCOME_MESSAGE =
  "Hello! I am CampusAssist.\nHow can I help you today?";

/**
 * The 6 suggested topic buttons displayed on the welcome screen and sidebar.
 * Clicking any button sends its sample question into the chat.
 */
export const SUGGESTED_TOPICS: SuggestedTopic[] = [
  {
    id: "admissions",
    label: "Admissions",
    description: "Application steps, eligibility & enrollment help",
    question: "Tell me about Admissions at Parul University.",
    iconName: "graduation",
  },
  {
    id: "placements",
    label: "Placements",
    description: "Career guidance, training & recruitment support",
    question: "Tell me about Placements at Parul University.",
    iconName: "briefcase",
  },
  {
    id: "exams",
    label: "Exams",
    description: "Timetables, hall tickets & result guidance",
    question: "Tell me about Exams at Parul University.",
    iconName: "clipboard",
  },
  {
    id: "fees",
    label: "Fees",
    description: "Payment process, receipts & scholarship queries",
    question: "Tell me about Fees at Parul University.",
    iconName: "wallet",
  },
  {
    id: "student-services",
    label: "Student Services",
    description: "Hostel, library, ID cards & campus support",
    question: "Tell me about Student Services at Parul University.",
    iconName: "heart",
  },
  {
    id: "university-info",
    label: "University Information",
    description: "Campus overview, departments & official portals",
    question: "Tell me about University Information for Parul University.",
    iconName: "building",
  },
];

interface SampleReply {
  topicLabel: string;
  text: string;
}

/**
 * Sample demonstration responses for Phase 1 (frontend-only).
 * Note: These avoid inventing specific dates, fee amounts, phone numbers,
 * or statistics. Live verified details will come from an API in Phase 2.
 */
const TOPIC_RESPONSES: Record<string, SampleReply> = {
  admissions: {
    topicLabel: "Admissions • Sample Response",
    text: [
      "Here is a sample guide for Admissions at Parul University:",
      "",
      "• Exploring Programs: Students typically start by choosing their undergraduate, postgraduate, or diploma program and checking the eligibility criteria.",
      "• Application & Documents: Applications are submitted through the official Parul University admissions portal along with required academic documents for verification.",
      "• Need Official Details? Because CampusAssist is currently in Phase 1 (demo mode), please check the official Parul University admissions portal or contact the Admissions Office for verified dates, seats, and requirements.",
    ].join("\n"),
  },
  placements: {
    topicLabel: "Placements • Sample Response",
    text: [
      "Here is a sample guide for Placements at Parul University:",
      "",
      "• Career Support: The Training & Placement Cell helps students prepare with aptitude practice, soft-skills training, resume reviews, and mock interviews.",
      "• Campus Drives: Eligible students can register for internship and full-time campus recruitment opportunities announced through university notices.",
      "• Need Official Details? Because CampusAssist is currently in Phase 1 (demo mode), please refer to official Training & Placement Cell circulars or your department placement coordinator for live schedules.",
    ].join("\n"),
  },
  exams: {
    topicLabel: "Exams • Sample Response",
    text: [
      "Here is a sample guide for Exams at Parul University:",
      "",
      "• Schedules & Hall Tickets: Exam timetables, seating plans, and hall tickets (admit cards) are shared ahead of each examination cycle.",
      "• Results & Re-evaluation: After exams conclude, results and instructions for grade verification or re-evaluation are published through official student channels.",
      "• Need Official Details? Because CampusAssist is currently in Phase 1 (demo mode), please check the official Parul University student portal or Examination Cell notices for exact exam dates and rules.",
    ].join("\n"),
  },
  fees: {
    topicLabel: "Fees • Sample Response",
    text: [
      "Here is a sample guide for Fees at Parul University:",
      "",
      "• Fee Payments: Students can generally pay academic or hostel fees through the authorized online payment portal or designated university channels and download receipts.",
      "• Scholarships & Installments: Queries related to scholarship eligibility, fee concessions, or payment deadlines are handled alongside supporting documents.",
      "• Need Official Details? Because CampusAssist is currently in Phase 1 (demo mode), please check your official student portal or the University Accounts Office for exact fee figures and due dates.",
    ].join("\n"),
  },
  "student-services": {
    topicLabel: "Student Services • Sample Response",
    text: [
      "Here is a sample guide for Student Services at Parul University:",
      "",
      "• Campus Facilities: Student services typically cover hostel accommodation support, library access, campus transport, student ID cards, and IT/portal help.",
      "• Student Support: Academic counseling, wellness support, and grievance redressal help desks assist students throughout the semester.",
      "• Need Official Details? Because CampusAssist is currently in Phase 1 (demo mode), please visit the Student Helpdesk or official Parul University portal for verified forms and office timings.",
    ].join("\n"),
  },
  "university-info": {
    topicLabel: "University Information • Sample Response",
    text: [
      "Here is a sample overview for University Information (Parul University):",
      "",
      "• Academic Structure: Parul University brings together multiple faculties, institutes, and student support departments on campus.",
      "• Staying Updated: Official academic calendars, circulars, event updates, and department directories are maintained on the university's official channels.",
      "• Need Official Details? Because CampusAssist is currently in Phase 1 (demo mode), please refer to Parul University's official website and student portal for verified information.",
    ].join("\n"),
  },
};

/**
 * Picks a friendly sample response based on keywords in the student's message.
 * This runs completely on the frontend with no API calls.
 */
export function getSampleResponse(userMessage: string): SampleReply {
  const normalized = userMessage.toLowerCase().trim();

  if (
    normalized.includes("admission") ||
    normalized.includes("apply") ||
    normalized.includes("enroll") ||
    normalized.includes("eligibility") ||
    normalized.includes("course")
  ) {
    return TOPIC_RESPONSES.admissions;
  }

  if (
    normalized.includes("placement") ||
    normalized.includes("career") ||
    normalized.includes("job") ||
    normalized.includes("internship") ||
    normalized.includes("recruit")
  ) {
    return TOPIC_RESPONSES.placements;
  }

  if (
    normalized.includes("exam") ||
    normalized.includes("result") ||
    normalized.includes("hall ticket") ||
    normalized.includes("admit card") ||
    normalized.includes("timetable") ||
    normalized.includes("marks")
  ) {
    return TOPIC_RESPONSES.exams;
  }

  if (
    normalized.includes("fee") ||
    normalized.includes("tuition") ||
    normalized.includes("payment") ||
    normalized.includes("receipt") ||
    normalized.includes("scholarship")
  ) {
    return TOPIC_RESPONSES.fees;
  }

  if (
    normalized.includes("student service") ||
    normalized.includes("hostel") ||
    normalized.includes("library") ||
    normalized.includes("transport") ||
    normalized.includes("id card") ||
    normalized.includes("support")
  ) {
    return TOPIC_RESPONSES["student-services"];
  }

  if (
    normalized.includes("university information") ||
    normalized.includes("parul") ||
    normalized.includes("campus") ||
    normalized.includes("department") ||
    normalized.includes("about")
  ) {
    return TOPIC_RESPONSES["university-info"];
  }

  if (
    normalized === "hi" ||
    normalized === "hello" ||
    normalized === "hey" ||
    normalized.startsWith("hi ") ||
    normalized.startsWith("hello ")
  ) {
    return {
      topicLabel: "Greeting • Demo Mode",
      text: [
        "Hello! Welcome to CampusAssist for Parul University.",
        "",
        "I am currently running in Phase 1 (Demo Mode) with sample responses. You can ask me about:",
        "• Admissions",
        "• Placements",
        "• Exams",
        "• Fees",
        "• Student Services",
        "• University Information",
      ].join("\n"),
    };
  }

  return {
    topicLabel: "Demo Mode • General Help",
    text: [
      "Thanks for your question! CampusAssist is currently in Phase 1 (frontend demo mode), so live AI answers and official university databases are not connected yet.",
      "",
      "For this demonstration, try asking about or clicking one of these topics:",
      "• Admissions",
      "• Placements",
      "• Exams",
      "• Fees",
      "• Student Services",
      "• University Information",
    ].join("\n"),
  };
}
