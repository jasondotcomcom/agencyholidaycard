// The ideas the Brainstorm throws. DRAFT copy until Jason approves.
// tags: any of tone (funny|sincere), era (nostalgic|modern), volume (loud|quiet), about (us|them).
// LOVE adds 1 to each tag's side. KILL adds 1 to the opposite side.
// Shuffle per run, but always include the one marked always:true.

export const AXES = {
  tone: ['funny', 'sincere'],
  era: ['nostalgic', 'modern'],
  volume: ['loud', 'quiet'],
  about: ['us', 'them'],
};

export const IDEAS = [
  { text: 'A yule log video, but it\'s our server room.', tags: { tone: 'funny', era: 'modern', volume: 'quiet', about: 'us' } },
  { text: 'Everyone\'s baby photo in a Santa hat.', tags: { tone: 'funny', era: 'nostalgic', about: 'us' } },
  { text: 'A handwritten note. Just a note.', tags: { tone: 'sincere', era: 'nostalgic', volume: 'quiet', about: 'them' } },
  { text: 'We plant a tree for every client.', tags: { tone: 'sincere', volume: 'quiet', about: 'them' } },
  { text: 'An 80s workout video. For the holidays.', tags: { tone: 'funny', era: 'nostalgic', volume: 'loud', about: 'us' } },
  { text: 'A snow globe of the office.', tags: { tone: 'sincere', era: 'nostalgic', volume: 'quiet', about: 'us' } },
  { text: 'The CEO raps.', tags: { tone: 'funny', volume: 'loud', about: 'us' } },
  { text: 'A playlist our clients would actually play.', tags: { era: 'modern', about: 'them' } },
  { text: 'A holiday card that\'s a game.', tags: { tone: 'funny', era: 'modern', volume: 'loud' }, always: true },
  { text: 'Carolers. Real ones. At their office.', tags: { tone: 'sincere', era: 'nostalgic', volume: 'loud', about: 'them' } },
  { text: 'One perfect photo of snow.', tags: { tone: 'sincere', volume: 'quiet' } },
  { text: 'An AI wrote it. We say so.', tags: { tone: 'funny', era: 'modern' } },
  { text: 'A recipe from everyone\'s grandma.', tags: { tone: 'sincere', era: 'nostalgic', about: 'them' } },
  { text: 'An ugly sweater, but it\'s the logo.', tags: { tone: 'funny', volume: 'loud', about: 'us' } },
  { text: 'A thank-you with their name spelled right.', tags: { tone: 'sincere', volume: 'quiet', about: 'them' } },
  { text: 'A countdown clock to our out-of-office.', tags: { tone: 'funny', era: 'modern', about: 'us' } },
];
