// One journal prompt a day. Prompts come from a "source" so a partner (for example a
// reflection-journal brand, once the app is in the App Store) can supply its own set
// later: add a source here and point ACTIVE_SOURCE at it. Everything else stays the same.

export type PromptSource = {
  key: string;
  name: string; // shown under the prompt, e.g. "Prompt from <brand>"
  credit?: string;
  link?: string;
  prompts: string[];
};

const BUILT_IN: PromptSource = {
  key: "built-in",
  name: "The Whole Shebang",
  prompts: [
    "What is one small thing that made today feel like yours?",
    "Who made your life a little easier this week, and how could you thank them?",
    "What are you carrying right now that you could set down?",
    "Describe a moment today you'd like to remember in ten years.",
    "What did you need today that you didn't get? How could you give it to yourself?",
    "What is something you're proud of that nobody else noticed?",
    "Where did your energy go today, and was it worth it?",
    "What's a belief about yourself you've outgrown?",
    "Write about a place that always makes you feel calm.",
    "What is one thing you'd tell yourself from a year ago?",
    "What are three things you're grateful for that you usually overlook?",
    "What drained you today, and what refilled you?",
    "What would make tomorrow feel 10% better?",
    "Which relationship in your life deserves more of your attention right now?",
    "What did you learn about yourself this week?",
    "What are you looking forward to, big or small?",
    "When did you feel most like yourself recently?",
    "What's something you've been putting off, and what's really behind it?",
    "Write a thank-you note to your body for something it did today.",
    "What boundary would protect your peace this week?",
    "What is a compliment you received that you haven't let yourself believe?",
    "What does a really good ordinary day look like for you?",
    "What made you laugh lately?",
    "What are you holding onto that's no longer serving you?",
    "Where in your life are you being too hard on yourself?",
    "What's a risk you're glad you took?",
    "What would you do this month if you weren't worried about what people think?",
    "Describe your mood today as weather. What's the forecast for tomorrow?",
    "What's a habit you're quietly building? How is it going?",
    "Who do you admire right now, and what about them do you want more of?",
    "What did today teach you about patience?",
    "Write about a time you surprised yourself.",
    "What does rest actually look like for you, not what it's supposed to look like?",
    "What's one thing in your home that makes you happy every time you see it?",
    "What would you like more of in your life this season? Less of?",
    "What is a hard thing you got through that you rarely give yourself credit for?",
    "Who are you becoming? What's one sign of it you saw today?",
    "What conversation do you need to have, and what's the first sentence?",
    "What are you curious about right now?",
    "If this week had a title, what would it be?",
    "What does 'enough' look like for you today?",
    "Write about someone who believed in you before you did.",
    "What part of your routine feels like a gift? What part feels like a chore?",
    "What is something you want to remember about this age?",
    "Where did you feel God, grace or goodness show up today?",
    "What would you do with a completely free Saturday?",
    "What's a worry you can let go of because it's out of your hands?",
    "What are you better at now than you were a year ago?",
    "What made today hard, and what helped even a little?",
    "Name a small win from today. Then name another.",
    "What do you want people to feel after they spend time with you?",
    "What is a dream you've stopped talking about? Why?",
    "Describe your ideal morning in detail.",
    "What did you do today that future you will thank you for?",
    "What is something you need to forgive yourself for?",
    "Which of your values showed up in how you spent today?",
    "What's something beautiful you noticed today?",
    "What are you saying yes to that you'd rather say no to?",
    "Write about a meal, song or smell that brings back a good memory.",
    "What does your heart need to hear today?",
    "How did you show love today, to someone else or to yourself?",
    "What is one thing you can simplify this week?",
    "What would you attempt if you knew you couldn't fail?",
    "What did you do this week just for fun?",
    "What's a lesson you keep relearning?",
    "Who is someone you'd like to reconnect with, and what's stopping you?",
    "What has been on your mind the most lately?",
    "What does success look like for you this month, in your own words?",
    "What helps you come back to yourself after a stressful day?",
    "Write about a tradition you love or want to start.",
    "What's something you're excited to create?",
    "What do you need to hear from someone that you could tell yourself instead?",
    "What are you most looking forward to this season?",
    "What would make this week feel meaningful, not just busy?",
    "When do you feel the most confident?",
    "What's an unexpected joy from the past few days?",
    "What do you wish more people knew about you?",
    "What would you like to stop apologizing for?",
    "Describe a person who makes you feel safe.",
    "What did you let go of today?",
    "What does your ideal life look like five years from now? What feels closest already?",
    "What part of today would you live again?",
    "What does taking care of yourself look like this week?",
    "What is a question you're sitting with right now?",
    "Write a letter to the version of you who will read this next year.",
    "What would 'slow down' look like tomorrow?",
    "Which promise to yourself do you want to keep this week?",
    "What are you learning to accept?",
    "What made you feel connected to someone today?",
    "What's one thing you'd like to be known for?",
  ],
};

export const SOURCES: PromptSource[] = [BUILT_IN];
export const ACTIVE_SOURCE = "built-in";

const DAY = 86_400_000;
/** Same prompt all day, a new one each day, cycling through the whole set before repeating. */
export function promptFor(date: Date, sourceKey = ACTIVE_SOURCE): { text: string; source: PromptSource } {
  const source = SOURCES.find((s) => s.key === sourceKey) ?? BUILT_IN;
  const n = source.prompts.length;
  const day = Math.floor(date.getTime() / DAY);
  const i = ((day * 37) % n + n) % n; // 37 is coprime with the list size, so it's a shuffle
  return { text: source.prompts[i], source };
}
