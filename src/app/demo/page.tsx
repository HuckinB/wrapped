import { notFound } from "next/navigation";
import { Story } from "@/components/story";
import { makeGuess, makeQuiz, makeReveal } from "@/lib/quiz";
import type { Section } from "@/lib/types";

export const dynamic = "force-dynamic";

// Dev-only preview of every slide type with fake data (no database needed).
export default function Demo() {
  if (process.env.NODE_ENV === "production") notFound();

  const sections: Section[] = [
    {
      platform: "snapchat",
      title: "Snapchat",
      accent: "",
      slides: [
        makeGuess({ question: "How many snaps do you think you sent in 2026?", answer: 288, unit: "snaps", reveal: "And you received 253." })!,
        makeQuiz({
          question: "Who was your top snapper in 2026?",
          correct: { label: "s•••••6", sub: "360 snaps" },
          others: ["k•••••1", "n•••••1", "a•••••x", "j•••••e", "m•••••y"].map((label, n) => ({ label, sub: `${50 - n * 7} snaps` })),
          count: 5,
          reveal: "s•••••6, with 360 snaps back and forth.",
          seed: "demo",
          label: "Who's your top snapper?",
        })!,
        { kind: "stat", label: "Snaps sent", value: "288", sub: "253 received" },
        makeReveal({ prompt: "Tap to reveal your Snapchat type", emoji: "📸", title: "The Snapper", text: "You sent 288 snaps but only 79 chats. Pictures over paragraphs." }),
      ],
    },
    {
      platform: "tiktok",
      title: "TikTok",
      accent: "",
      slides: [
        makeGuess({ question: "How many hours do you think you spent scrolling TikTok in 2026?", answer: 384, unit: "hours", reveal: "About 383h 59m (estimated), or 16.0 full days of your year." }),
        makeQuiz({
          question: "Which month did you watch the most TikTok in 2026?",
          correct: { label: "October", sub: "17,165 videos" },
          others: [{ label: "March", sub: "13,019 videos" }, { label: "August", sub: "13,242 videos" }, { label: "January", sub: "10,506 videos" }],
          reveal: "October, with 17,165 videos.",
          seed: "demo2",
        })!,
        makeReveal({ prompt: "Tap to reveal your scroller type", emoji: "🦉", title: "The Night Owl", text: "Most of your scrolling happens between midnight and 6am. Sleep is optional." }),
      ],
    },
  ];

  return <Story year={2026} sections={sections} />;
}
