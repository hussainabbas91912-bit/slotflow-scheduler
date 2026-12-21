export type IntakeQuestionType = "text" | "textarea";

export interface IntakeQuestion {
  id: string;
  label: string;
  type: IntakeQuestionType;
  required: boolean;
}

/** Settings that shape the public booking page. */
export interface Branding {
  avatarUrl: string;
  bio: string;
  /** Hex color, e.g. "#FF922B". */
  accentColor: string;
  intakeQuestions: IntakeQuestion[];
}
