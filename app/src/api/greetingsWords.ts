import type { Word } from './types';

// Headwords from the supplied greetings lexicon; none are native-speaker verified.
const GREETING_IMAGE_BASE_URL =
  'https://raw.githubusercontent.com/alex9r/rwc-rohingya-english-app/65df5ca2f22e7ad1f1146d39fb4959588fe422ac/ml/translation/data/Images_2';

const entries: [string, string, string | null][] = [
  ['greeting_001', 'Hello', 's\u00f3lam'],
  ['greeting_002', 'Goodbye', 'Khoda hafiz'],
  ['greeting_003', 'Welcome', 'm\u00f3rhaba'],
  ['greeting_004', 'Thanks', 'c\u00fakuria'],
  ['greeting_005', 'Please', 'me\u00e9rbanigor\u00ed'],
  ['greeting_006', 'Sorry', 'afs\u00fas'],
  ['greeting_007', 'Yes', '\u00f3i'],
  ['greeting_008', 'No', 'no\u00f3'],
  ['greeting_009', 'Okay', 'aicc\u00e1'],
  ['greeting_010', 'Good', 'gom'],
  ['greeting_011', 'Fine', 'gom'],
  ['greeting_012', 'Happy', 'k\u00faci'],
  ['greeting_013', 'Nice', 'c\u00fandor'],
  ['greeting_014', 'Well', 'b\u00e1la'],
  ['greeting_015', 'Name', 'nam'],
  ['greeting_016', 'Friend', 'dust\u00f3'],
  ['greeting_017', 'Family', 'f\u00e9mli'],
  ['greeting_018', 'Guest', 'me\u00e9man'],
  ['greeting_019', 'Meet', 'mulakot gor\u00e9'],
  ['greeting_020', 'Greet', null],
  ['greeting_021', 'Introduce', 'sinno do'],
  ['greeting_022', 'Thank', 'c\u00fakuria gor'],
  ['greeting_023', 'Help', 'modotgor'],
  ['greeting_024', 'Speak', 'hot\u00e1ho\u00f3'],
  ['greeting_025', 'Listen', 'f\u00fan'],
  ['greeting_026', 'Understand', 'buz\u00ed'],
  ['greeting_027', 'Today', 'aijja'],
  ['greeting_028', 'Tomorrow', 'hailla'],
  ['greeting_029', 'Morning', 'be\u00e9inna'],
  ['greeting_030', 'Evening', 'h\u00e1zinn\u00e1'],
  ['greeting_031', 'Excuse me', 'ekken\u00e1 gor\u00ed'],
  ['greeting_032', 'Polite', 'c\u00f3ibbot\u00e1'],
  ['greeting_033', 'Respect', 'izzot'],
  ['greeting_034', 'Kind', 'noromdil ola'],
  ['greeting_035', 'Introduction', 'taarif'],
  ['greeting_036', 'Conversation', 'hot\u00e1 b\u00e1ttra'],
  ['greeting_037', 'Invitation', 'dawot'],
  ['greeting_038', 'Visitor', 'ziyarot gor\u00f3ya'],
  ['greeting_039', 'Grateful', 'c\u00fakurguzar'],
  ['greeting_040', 'Peace', 'c\u00e1nti'],
];

export const greetingWords: Word[] = entries.map(([id, english, rohingyalish]) => ({
  id,
  categoryId: 'greetings',
  english,
  rohingyalish,
  rohingya: null,
  imageUrl: `${GREETING_IMAGE_BASE_URL}/rohingya_${id.slice('greeting_'.length)}.png`,
  audioUrl: null,
  verification: 'pending_review',
}));
