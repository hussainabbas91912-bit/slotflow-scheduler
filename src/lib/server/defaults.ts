/** Mon–Fri 09:00–17:00, used for new accounts. Sat/Sun rows are kept but disabled. */
export const DEFAULT_AVAILABILITY = [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
  dayOfWeek,
  startTime: "09:00",
  endTime: "17:00",
  isEnabled: dayOfWeek >= 1 && dayOfWeek <= 5,
}));

export const DEFAULT_INTAKE_QUESTIONS = [
  { id: "q_topic", label: "What would you like to discuss?", type: "textarea", required: false },
];

/** Password rule shared by signup and the admin seed. */
export const PASSWORD_RULE = {
  min: 10,
  test: (pw: string) => pw.length >= 10 && /[a-z]/.test(pw) && /[A-Z]/.test(pw) && /\d/.test(pw),
  message: "Use at least 10 characters with upper and lower case letters and a number.",
};
