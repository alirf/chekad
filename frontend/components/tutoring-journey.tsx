type JourneyIconName = "teacher" | "calendar" | "receipt" | "classroom" | "support";

const journeySteps: Array<{
  number: string;
  title: string;
  description: string;
  icon: JourneyIconName;
}> = [
  {
    number: "01",
    title: "انتخاب مدرس",
    description: "پروفایل مدرسان را بر اساس تخصص، سوابق آموزشی و تناسب با نیازت بررسی کن. درخواستت برای هماهنگی نهایی ارزیابی می‌شود.",
    icon: "teacher",
  },
  {
    number: "02",
    title: "هماهنگی زمان جلسه",
    description: "زمان مناسب با توجه به ظرفیت مدرس و هماهنگی با دانش‌آموز و خانواده مشخص می‌شود.",
    icon: "calendar",
  },
  {
    number: "03",
    title: "شفاف‌سازی هزینه",
    description: "هزینه و جزئیات برگزاری پیش از شروع کلاس اعلام می‌شود تا با آگاهی و توافق تصمیم بگیری.",
    icon: "receipt",
  },
  {
    number: "04",
    title: "برگزاری کلاس",
    description: "پس از نهایی‌شدن هماهنگی‌ها، جلسه با مدرس و به شیوه توافق‌شده برگزار می‌شود.",
    icon: "classroom",
  },
  {
    number: "05",
    title: "پشتیبانی و بازخورد",
    description: "پس از جلسه می‌توانی نظر و بازخوردت را با تیم چکاد در میان بگذاری تا برای ادامه مسیر همراهت باشیم.",
    icon: "support",
  },
];

function JourneyIcon({ name }: { name: JourneyIconName }) {
  const common = {
    viewBox: "0 0 80 80",
    fill: "none",
    "aria-hidden": true as const,
    focusable: false as const,
  };

  switch (name) {
    case "teacher":
      return (
        <svg {...common}>
          <circle cx="34" cy="28" r="13" stroke="currentColor" strokeWidth="2.8" />
          <path d="M12 65c2-13 10-20 22-20s20 7 22 20" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
          <path d="m51 49 9 9 13-16" stroke="#E8AE43" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="34" cy="28" r="5" fill="#DCEAF7" />
        </svg>
      );
    case "calendar":
      return (
        <svg {...common}>
          <rect x="12" y="17" width="56" height="48" rx="7" stroke="currentColor" strokeWidth="2.8" />
          <path d="M12 31h56" stroke="currentColor" strokeWidth="2.8" />
          <path d="M26 10v14M54 10v14" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M24 41h8v8h-8zM39 41h8v8h-8zM24 54h8v6h-8z" fill="#DCEAF7" stroke="currentColor" strokeWidth="1.7" />
          <circle cx="58" cy="57" r="13" fill="#F4BE59" />
          <path d="M58 50v8l5 3" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case "receipt":
      return (
        <svg {...common}>
          <path d="M20 12h40v55l-7-5-7 5-6-5-7 5-6-5-7 5V12Z" fill="#F1F7FC" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M29 27h22M29 37h22M29 47h13" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" />
          <circle cx="56" cy="55" r="13" fill="#F4BE59" />
          <path d="m50 55 4 4 8-9" stroke="#fff" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "classroom":
      return (
        <svg {...common}>
          <rect x="10" y="15" width="60" height="42" rx="6" fill="#EAF4FC" stroke="currentColor" strokeWidth="2.8" />
          <path d="M10 25h60" stroke="currentColor" strokeWidth="2.8" />
          <circle cx="18" cy="20" r="1.5" fill="#2C91C5" />
          <circle cx="24" cy="20" r="1.5" fill="#2C91C5" />
          <path d="m34 34 15 8-15 8V34Z" fill="#2D92C4" />
          <path d="M29 67h22M40 57v10" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case "support":
      return (
        <svg {...common}>
          <path d="M13 43v-5a27 27 0 0 1 54 0v5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          <rect x="10" y="39" width="13" height="22" rx="6" fill="#DCEAF7" stroke="currentColor" strokeWidth="2.5" />
          <rect x="57" y="39" width="13" height="22" rx="6" fill="#DCEAF7" stroke="currentColor" strokeWidth="2.5" />
          <path d="M58 61c-3 8-10 10-20 10" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
          <rect x="31" y="65" width="11" height="8" rx="4" fill="#F4BE59" />
          <path d="M29 39h22" stroke="#2D92C4" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
  }
}

export function TutoringJourney() {
  return (
    <section className="tutors-journey-section" aria-labelledby="tutors-journey-title">
      <div className="container tutors-journey-container">
        <header className="tutors-journey-heading">
          <span className="tutors-journey-kicker"><i aria-hidden="true" />مسیر دریافت تدریس خصوصی<i aria-hidden="true" /></span>
          <h2 id="tutors-journey-title">از انتخاب معلم تا پشتیبانی بعد از جلسه</h2>
          <p>فرآیند هماهنگی کلاس در چکاد ساده، شفاف و مرحله‌به‌مرحله است.</p>
        </header>

        <div className="tutors-journey-grid">
          {journeySteps.map((step) => (
            <article className="tutors-journey-card" key={step.number}>
              <span className="tutors-journey-number">{step.number}</span>
              <div className="tutors-journey-icon">
                <JourneyIcon name={step.icon} />
              </div>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
