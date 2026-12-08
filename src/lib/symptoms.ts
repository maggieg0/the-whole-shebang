// Every symptom worth logging, grouped by body system. Some have their own scale.
export const SCALES: Record<string, string[]> = {
  headache: ["Mild", "Medium", "Heavy migraine"],
  bristol: ["Type 1 · hard lumps", "Type 2 · lumpy", "Type 3 · cracked", "Type 4 · smooth", "Type 5 · soft blobs", "Type 6 · mushy", "Type 7 · watery"],
  flow: ["Spotting", "Light", "Medium", "Heavy"],
  bruise: ["Small", "Medium", "Large"],
  default: ["Mild", "Moderate", "Severe"],
};

export const SYMPTOMS: { group: string; items: { name: string; scale?: keyof typeof SCALES; askLocation?: boolean }[] }[] = [
  { group: "Head & neurological", items: [
    { name: "Headache", scale: "headache", askLocation: true }, { name: "Migraine with aura", scale: "headache" }, { name: "Tension headache", scale: "headache" }, { name: "Sinus headache", scale: "headache" },
    { name: "Dizziness" }, { name: "Vertigo / room spinning" }, { name: "Lightheaded / faint" }, { name: "Brain fog" }, { name: "Trouble concentrating" }, { name: "Memory lapses" },
    { name: "Numbness or tingling", askLocation: true }, { name: "Tremor / shakiness" }, { name: "Light sensitivity" }, { name: "Sound sensitivity" }, { name: "Visual aura / flashing lights" },
  ] },
  { group: "Digestion & bathroom", items: [
    { name: "Bowel movement", scale: "bristol" }, { name: "Diarrhea", scale: "bristol" }, { name: "Constipation" }, { name: "Bloating" }, { name: "Gas" }, { name: "Stomach pain / cramps", askLocation: true },
    { name: "Nausea" }, { name: "Vomiting" }, { name: "Heartburn / acid reflux" }, { name: "Indigestion" }, { name: "Loss of appetite" }, { name: "Increased appetite / cravings" },
    { name: "Blood in stool" }, { name: "Mucus in stool" }, { name: "Urgency" }, { name: "Frequent urination" }, { name: "Painful urination" }, { name: "Food intolerance reaction" },
  ] },
  { group: "Skin", items: [
    { name: "Bruising", scale: "bruise", askLocation: true }, { name: "Rash", askLocation: true }, { name: "Hives", askLocation: true }, { name: "Itching", askLocation: true }, { name: "Acne / breakout", askLocation: true },
    { name: "Dry skin" }, { name: "Eczema flare", askLocation: true }, { name: "Swelling", askLocation: true }, { name: "Cut / scrape", askLocation: true }, { name: "Burn", askLocation: true }, { name: "Sunburn" }, { name: "Hair shedding" }, { name: "Brittle nails" }, { name: "Cold sore" },
  ] },
  { group: "Pain & muscles", items: [
    { name: "Back pain", askLocation: true }, { name: "Neck pain" }, { name: "Shoulder pain", askLocation: true }, { name: "Joint pain", askLocation: true }, { name: "Muscle aches", askLocation: true }, { name: "Muscle cramps / spasms", askLocation: true },
    { name: "Jaw pain / TMJ" }, { name: "Teeth grinding" }, { name: "Stiffness" }, { name: "Injury / sprain", askLocation: true }, { name: "Foot pain", askLocation: true }, { name: "Knee pain", askLocation: true }, { name: "Hip pain", askLocation: true },
  ] },
  { group: "Energy & sleep", items: [
    { name: "Fatigue" }, { name: "Low energy" }, { name: "Insomnia / trouble falling asleep" }, { name: "Waking at night" }, { name: "Oversleeping" }, { name: "Daytime sleepiness" }, { name: "Vivid dreams / nightmares" }, { name: "Restless legs" }, { name: "Night sweats" },
  ] },
  { group: "Mood & mind", items: [
    { name: "Anxiety" }, { name: "Panic attack" }, { name: "Low mood" }, { name: "Irritability" }, { name: "Mood swings" }, { name: "Stress" }, { name: "Overwhelm" }, { name: "Racing thoughts" }, { name: "Low motivation" }, { name: "Crying spells" },
  ] },
  { group: "Cycle & hormones", items: [
    { name: "Period", scale: "flow" }, { name: "Spotting", scale: "flow" }, { name: "Menstrual cramps" }, { name: "PMS" }, { name: "Breast tenderness" }, { name: "Ovulation pain" }, { name: "Hot flashes" },
    { name: "Unusual discharge" }, { name: "Low libido" }, { name: "Hormonal acne" }, { name: "Water retention" },
  ] },
  { group: "Breathing, heart & immune", items: [
    { name: "Cough" }, { name: "Sore throat" }, { name: "Congestion / stuffy nose" }, { name: "Runny nose" }, { name: "Sneezing" }, { name: "Seasonal allergies" }, { name: "Shortness of breath" }, { name: "Wheezing" },
    { name: "Chest pain / tightness" }, { name: "Heart racing / palpitations" }, { name: "Fever" }, { name: "Chills" }, { name: "Swollen glands" }, { name: "Ear pain", askLocation: true }, { name: "Earache / ringing in ears" }, { name: "Cold or flu symptoms" },
  ] },
  { group: "Eyes & mouth", items: [
    { name: "Dry eyes" }, { name: "Eye strain" }, { name: "Blurry vision" }, { name: "Red / itchy eyes" }, { name: "Dry mouth" }, { name: "Mouth sore / ulcer" }, { name: "Tooth pain", askLocation: true }, { name: "Bleeding gums" },
  ] },
  { group: "Other", items: [
    { name: "Dehydration" }, { name: "Feeling cold" }, { name: "Feeling hot" }, { name: "Sugar crash / shaky" }, { name: "Weight change" }, { name: "Medication side effect" }, { name: "Allergic reaction", askLocation: true }, { name: "Something else" },
  ] },
];

export const ALL_SYMPTOMS = SYMPTOMS.flatMap((g) => g.items);
export const scaleFor = (name: string) => SCALES[ALL_SYMPTOMS.find((s) => s.name === name)?.scale ?? "default"];
