import { SubtitleTrack } from '../types/media';
import { parseSrt } from './subtitleParser';

const ENGLISH_DEMO_SRT = `1
00:00:00,200 --> 00:00:06,500
Thursday, October 31st. The city streets are crowded for the holiday.

2
00:00:07,000 --> 00:00:14,000
Even with the rain, hidden in the chaos is the element waiting to strike.

3
00:00:14,500 --> 00:00:24,000
Two years of nights have turned me into a nocturnal animal.

4
00:00:24,500 --> 00:00:45,000
They think I’m hiding in the shadows... but I am the shadows.

5
00:00:45,500 --> 00:01:20,000
When that light hits the sky, it’s not just a call — it’s a warning.

6
00:01:20,500 --> 00:01:50,000
Fear is a tool. When the storm breaks over Gotham, every secret surfaces.

7
00:01:50,500 --> 00:02:40,000
A trail of cryptic riddles leads deeper into the city’s forgotten foundations.

8
00:02:40,500 --> 00:04:15,000
Vengeance won’t change the past. People need hope to know someone is watching over them.
`;

const PERSIAN_DEMO_SRT = `1
00:00:00,200 --> 00:00:06,500
پنج‌شنبه، ۳۱ اکتبر؛ خیابان‌های شهر در باران و سکوت شب غرق شده‌اند.

2
00:00:07,000 --> 00:00:14,000
حتی در دل طوفان، نشانه‌ای پنهان در میان سایه‌ها منتظر لحظه حمله است...

3
00:00:14,500 --> 00:00:24,000
دو سال شب‌بیداری، مرا به بخشی از تاریکی این شهر تبدیل کرده است.

4
00:00:24,500 --> 00:00:45,000
آن‌ها فکر می‌کنند در سایه‌ها پنهان شده‌ام؛ اما من خودِ سایه‌ها هستم!

5
00:00:45,500 --> 00:01:20,000
وقتی آن نور در آسمان می‌درخشد، تنها یک فراخوان نیست — یک هشدار است.

6
00:01:20,500 --> 00:01:50,000
ترس یک ابزار است؛ وقتی طوفان بر گاتهام فرود می‌آید، هر رازی آشکار می‌شود.

7
00:01:50,500 --> 00:02:40,000
ردپای معماهای مرموز ما را به عمیق‌ترین لایه‌های پنهان شهر می‌کشاند.

8
00:02:40,500 --> 00:04:15,000
انتقام گذشته را تغییر نمی‌دهد؛ مردم به امید نیاز دارند تا بدانند کسی مراقبشان است.
`;

const ARABIC_DEMO_SRT = `1
00:00:00,200 --> 00:00:14,000
تحت أمطار الليل الغزيرة، تخفي المدينة أسراراً أعمق مما يبدو في الظلام.

2
00:00:14,500 --> 00:00:45,000
يظنون أنني أختبئ في الظلال، لكنني أنا الظلال نفسها!

3
00:00:45,500 --> 00:01:50,000
عندما يضيء ذلك الشعاع في السماء، فهو ليس مجرد نداء — بل تحذير.

4
00:01:50,500 --> 00:04:15,000
الانتقام لا يغير الماضي، بل الأمل هو ما يعيد النور إلى هذه المدينة.
`;

export const BUILTIN_SUBTITLE_TRACKS: SubtitleTrack[] = [
  {
    id: 'sub-en',
    label: 'English (CC)',
    language: 'en',
    isRtlDefault: false,
    cues: parseSrt(ENGLISH_DEMO_SRT),
  },
  {
    id: 'sub-fa',
    label: 'Persian (فارسی) — RTL',
    language: 'fa',
    isRtlDefault: true,
    cues: parseSrt(PERSIAN_DEMO_SRT),
  },
  {
    id: 'sub-ar',
    label: 'Arabic (العربية) — RTL',
    language: 'ar',
    isRtlDefault: true,
    cues: parseSrt(ARABIC_DEMO_SRT),
  },
];
