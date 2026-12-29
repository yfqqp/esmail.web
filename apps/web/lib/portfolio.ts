export const portfolio = {
  ar: {
    projects: {
      eyebrow: "مختبر الأفكار والتجارب", title: "أعمال تبدأ بسؤال وتنتهي بتجربة.",
      intro: "مجموعة من النماذج والتجارب التي تجمع بين الإلكترونيات والبرمجة وحل المشكلات. أوضح هنا الفكرة وما تم بناؤه دون تقديم النموذج الأولي كمنتج نهائي.",
      featured: "مشاريع مختارة", status: "نموذج أولي / تجربة تعليمية",
      items: [
        { number: "01", name: "الخزان الذكي", category: "أنظمة مدمجة · Arduino", summary: "نظام لمراقبة مستوى المياه والتحكم في إعادة التعبئة تلقائياً، مع إيقاف الضخ عند وصول الخزان إلى المستوى المحدد.", challenge: "تقليل الحاجة إلى المراقبة اليدوية وتجنب امتلاء الخزان بشكل زائد.", approach: "استخدام حساسات مستوى مع متحكم Arduino للتحقق من الحالة والتحكم في المضخة.", outcome: "نموذج يوضح كيف يمكن للحساسات والتحكم المبرمج أتمتة مهمة منزلية بسيطة.", tags: ["Arduino", "حساسات", "تحكم آلي"] },
        { number: "02", name: "المزرعة الذكية", category: "روبوتات · استشعار", summary: "فكرة نظام يساعد على حماية المزروعات من الطيور باستخدام الاستشعار وتوجيه وسيلة إبعاد عند رصد حركة قريبة.", challenge: "الاستجابة للحركة القريبة دون تشغيل النظام باستمرار.", approach: "دمج حساس مسافة مع آلية توجيه لرشاش مياه عند تحقق شرط الاستشعار.", outcome: "تجربة تربط الاستشعار بالفعل الميكانيكي ضمن نظام بسيط.", tags: ["حساس مسافة", "ميكانيكا", "أتمتة"] },
        { number: "03", name: "روبوت المساعد الطبي", category: "روبوتات · أفكار تطبيقية", summary: "تصور لروبوت مساعد يركز على دعم بعض المهام الأولية وتقديم تفاعل منظم مع المستخدم.", challenge: "تحويل فكرة المساعدة إلى وظائف واضحة يمكن اختبارها وتطويرها.", approach: "تقسيم الفكرة إلى وحدات: استقبال الطلب، الحركة أو الاستجابة، وتقديم المعلومة.", outcome: "تصور تعليمي لاستكشاف تقاطع الروبوتات مع الخدمات اليومية، وليس جهازاً طبياً معتمداً.", tags: ["روبوتات", "تفاعل", "تصميم أنظمة"] },
        { number: "04", name: "المنزل الآمن", category: "أنظمة ذكية · أتمتة منزلية", summary: "تصور لنظام منزلي يراقب بعض الحالات غير المعتادة ويحوّلها إلى تنبيهات أو استجابات يمكن للمستخدم متابعتها.", challenge: "تجميع إشارات منزلية مختلفة في تجربة مفهومة بدلاً من التعامل مع كل حالة بمعزل عن الأخرى.", approach: "تقسيم النظام إلى وحدات استشعار ومعالجة وتنبيه، مع إبقاء الاستجابة واضحة وقابلة للتحقق.", outcome: "تصور تعليمي لاستكشاف كيفية ربط الاستشعار بالأتمتة المنزلية، دون ادعاء وجود نظام أمني معتمد.", tags: ["استشعار", "أتمتة منزلية", "أنظمة مدمجة"] },
        { number: "05", name: "روبوت الملاحة الذاتية", category: "روبوتات · حركة وتحكم", summary: "نموذج روبوتي يستكشف فكرة الحركة داخل بيئة محددة مع الاعتماد على الاستشعار لاتخاذ قرارات التنقل.", challenge: "تمكين الروبوت من إدراك العوائق وتعديل مساره بدلاً من اتباع حركة ثابتة فقط.", approach: "ربط قراءة الحساسات بمنطق تحكم يحدد الاستمرار أو التوقف أو تغيير الاتجاه.", outcome: "تجربة تعليمية لفهم العلاقة بين الاستشعار واتخاذ القرار والتحكم في الحركة.", tags: ["روبوتات", "ملاحة", "تحكم"] }
      ],
      noteTitle: "من الفكرة إلى النسخة التالية", note: "هذه المشاريع توثق مراحل تعلم وتجريب. يمكن إضافة صور البناء والمخططات والنتائج التفصيلية بعد مراجعة المواد الأصلية واعتمادها."
    },
    experience: {
      eyebrow: "المسار والتعلّم", title: "التعلّم بالممارسة، ثم البناء على ما تعلّمته.",
      intro: "مسار تشكّل من تجارب الروبوتات والمسابقات، ويتواصل اليوم مع الدراسة التحضيرية في روسيا وتطوير المنتجات الرقمية.",
      timeline: [
        { date: "2019", achievementSlug: "school-creativity-award", title: "جائزة الإبداع — مسابقة مدرسية داخلية", description: "تقدير لمبادرة إبداعية ضمن الأنشطة المدرسية." },
        { date: "2020", achievementSlug: "national-virtual-robotics-ai-championship", title: "المركز الأول — البطولة الوطنية الافتراضية للروبوت والذكاء الاصطناعي", description: "مشاركة ضمن فريق من ثمانية أعضاء في منافسة افتراضية، من 28 نوفمبر إلى 17 ديسمبر 2020." },
        { date: "2020", achievementSlug: "aden-governorate-robotics-ai-award", title: "جائزة التميّز — مسابقة الروبوت والذكاء الاصطناعي بمحافظة عدن", description: "تكريم عن المشاركة والتميّز في مجال الروبوتات والذكاء الاصطناعي." },
        { date: "2026–الآن", achievementSlug: null, title: "الدراسة التحضيرية والتطوير المستقل", description: "مواصلة الدراسة التحضيرية في روسيا، والاستعداد للتخصص في الميكاترونكس والروبوتات والأنظمة الذكية، إلى جانب بناء مشاريع برمجية مستقلة." }
      ],
      skillsTitle: "مجالات أعمل على تطويرها", skills: ["الروبوتات والأنظمة الميكانيكية", "Arduino والإلكترونيات الأساسية", "حل المشكلات والنمذجة الأولية", "الذكاء الاصطناعي وتطبيقاته", "تطوير الويب والمنتجات الرقمية", "التصميم وتجربة المستخدم"],
      note: "التواريخ والأوصاف هنا تلخص المشاركات والجوائز التعليمية. لا تمثل خبرة وظيفية أو اعتماداً مهنياً."
    },
    contact: {
      eyebrow: "لنبدأ محادثة", title: "لديك فكرة أو مشروع؟ يسعدني أن أسمع عنه.",
      intro: "للتعاون التقني أو مناقشة مشروع أو تبادل الأفكار حول الهندسة والمنتجات الرقمية، يمكنك التواصل عبر البريد أو GitHub.",
      emailLabel: "البريد الإلكتروني", githubLabel: "المشاريع البرمجية", emailAction: "إرسال رسالة", githubAction: "زيارة GitHub",
      response: "يفضل أن تتضمن الرسالة نبذة قصيرة عنك، وموضوع التواصل، وأي روابط أو تفاصيل تساعد على فهم الفكرة.",
      availability: "التواصل مفتوح للاستفسارات والتعاون المناسب."
    },
    nav: { home: "الرئيسية", about: "عنّي", projects: "المشاريع", experience: "المسار", contact: "تواصل" },
    footer: "مساحة للفضول والإبداع والتطوّر المستمر."
  },
  en: {
    projects: {
      eyebrow: "IDEAS, BUILDS & EXPERIMENTS", title: "Work that starts with a question.",
      intro: "A collection of explorations combining electronics, programming and practical problem-solving. Each entry distinguishes the concept and prototype from a finished product.",
      featured: "Selected projects", status: "Prototype / learning project",
      items: [
        { number: "01", name: "Smart Tank", category: "Embedded systems · Arduino", summary: "A water-level monitoring concept that controls automatic refilling and stops the pump when the selected level is reached.", challenge: "Reduce manual monitoring and prevent a tank from overfilling.", approach: "Use level sensors with an Arduino controller to evaluate the state and switch the pump.", outcome: "A prototype demonstrating how sensing and programmed control can automate a simple household task.", tags: ["Arduino", "Sensors", "Automation"] },
        { number: "02", name: "Smart Farm", category: "Robotics · Sensing", summary: "An idea for protecting crops from birds by detecting nearby movement and triggering a directed water-spray mechanism.", challenge: "Respond to nearby movement without running the mechanism continuously.", approach: "Combine a distance sensor with a directed water-spray mechanism when a detection condition is met.", outcome: "An experiment connecting sensing with a physical response in a simple system.", tags: ["Distance sensor", "Mechanisms", "Automation"] },
        { number: "03", name: "Doctor Assistant Robot", category: "Robotics · Applied concepts", summary: "A robot concept focused on assisting with selected preliminary tasks and providing structured interaction.", challenge: "Turn a broad assistance idea into clear functions that can be tested and improved.", approach: "Break the concept into modules for receiving a request, responding or moving, and presenting information.", outcome: "An educational exploration of robotics in everyday services, not a certified medical device.", tags: ["Robotics", "Interaction", "Systems design"] },
        { number: "04", name: "Safe Home", category: "Smart systems · Home automation", summary: "A home-system concept that monitors selected unusual conditions and turns them into alerts or responses a user can review.", challenge: "Bring different household signals into one understandable experience instead of treating every event in isolation.", approach: "Separate the concept into sensing, processing and notification modules, keeping each response clear and verifiable.", outcome: "An educational exploration of sensing and home automation, not a claim of a certified security system.", tags: ["Sensing", "Home automation", "Embedded systems"] },
        { number: "05", name: "Autonomous Navigation Robot", category: "Robotics · Motion & control", summary: "A robotics experiment exploring movement through a defined environment while using sensor input to inform navigation decisions.", challenge: "Allow a robot to detect obstacles and adjust its path rather than relying only on a fixed movement sequence.", approach: "Connect sensor readings to control logic that determines whether to continue, stop or change direction.", outcome: "A learning project about the relationship between sensing, decision-making and motion control.", tags: ["Robotics", "Navigation", "Control"] }
      ],
      noteTitle: "From concept to the next iteration", note: "These entries document learning and prototyping. Build photos, diagrams and detailed results can be added after the original project materials are reviewed and approved."
    },
    experience: {
      eyebrow: "LEARNING & EXPERIENCE", title: "Learn by making. Improve by reflecting.",
      intro: "A path shaped by robotics projects and competitions, now continuing through preparatory studies in Russia and independent digital product development.",
      timeline: [
        { date: "2019", achievementSlug: "school-creativity-award", title: "Creativity Award — internal school competition", description: "Recognition for a creative initiative in a school activity." },
        { date: "2020", achievementSlug: "national-virtual-robotics-ai-championship", title: "First Place — First National Virtual Robotics & AI Championship", description: "Competed as part of an eight-member team in the virtual championship, held from November 28 to December 17, 2020." },
        { date: "2020", achievementSlug: "aden-governorate-robotics-ai-award", title: "Excellence Award — Aden Governorate Robotics & AI Competition", description: "Recognition for participation and achievement in robotics and artificial intelligence." },
        { date: "2026–present", achievementSlug: null, title: "Preparatory studies & independent development", description: "Completing preparatory studies in Russia while preparing for further study in mechatronics, robotics and intelligent systems, alongside independent software projects." }
      ],
      skillsTitle: "Areas I'm developing", skills: ["Robotics and mechanical systems", "Arduino and foundational electronics", "Problem-solving and prototyping", "Artificial intelligence applications", "Web and digital product development", "Design and user experience"],
      note: "Dates and descriptions summarize educational participation and awards. They do not represent employment history or professional certification."
    },
    contact: {
      eyebrow: "START A CONVERSATION", title: "Have an idea or a project? Let's talk.",
      intro: "For technical collaboration, project discussions or exchanging ideas about engineering and digital products, reach out by email or GitHub.",
      emailLabel: "Email", githubLabel: "Code & projects", emailAction: "Write an email", githubAction: "Visit GitHub",
      response: "A short introduction, the reason for reaching out and any useful links will help me understand your message.",
      availability: "Open to enquiries and relevant collaboration."
    },
    nav: { home: "Home", about: "About", projects: "Projects", experience: "Journey", contact: "Contact" },
    footer: "A place for curiosity, craft and continuous progress."
  },
  ru: {
    projects: {
      eyebrow: "ИДЕИ, ПРОЕКТЫ И ЭКСПЕРИМЕНТЫ", title: "Работа, которая начинается с вопроса.",
      intro: "Подборка экспериментов на стыке электроники, программирования и практического решения задач. Здесь прототипы отделены от готовых продуктов.",
      featured: "Избранные проекты", status: "Прототип / учебный проект",
      items: [
        { number: "01", name: "Умный резервуар", category: "Встроенные системы · Arduino", summary: "Концепция контроля уровня воды с автоматическим наполнением и остановкой насоса при достижении заданного уровня.", challenge: "Сократить необходимость ручного контроля и предотвратить переполнение.", approach: "Датчики уровня и контроллер Arduino определяют состояние и управляют насосом.", outcome: "Прототип показывает, как датчики и программное управление автоматизируют бытовую задачу.", tags: ["Arduino", "Датчики", "Автоматизация"] },
        { number: "02", name: "Умная ферма", category: "Робототехника · Датчики", summary: "Идея защиты посевов от птиц: обнаружение движения поблизости и запуск направленного распыления воды.", challenge: "Реагировать на движение, не запуская механизм постоянно.", approach: "Датчик расстояния связан с направленным механизмом распыления при выполнении условия обнаружения.", outcome: "Эксперимент объединяет сенсорику и физическое действие в простой системе.", tags: ["Датчик расстояния", "Механика", "Автоматизация"] },
        { number: "03", name: "Робот-помощник врачу", category: "Робототехника · Прикладные идеи", summary: "Концепция робота для помощи в отдельных предварительных задачах и структурированного взаимодействия с пользователем.", challenge: "Разделить общую идею помощи на понятные функции, которые можно проверять и улучшать.", approach: "Разделение на модули приёма запроса, движения или ответа и предоставления информации.", outcome: "Учебное исследование применения робототехники в повседневных сервисах, не сертифицированное медицинское устройство.", tags: ["Робототехника", "Взаимодействие", "Системный дизайн"] },
        { number: "04", name: "Безопасный дом", category: "Интеллектуальные системы · Автоматизация дома", summary: "Концепция домашней системы, которая отслеживает отдельные нестандартные ситуации и преобразует их в уведомления или понятные реакции.", challenge: "Объединить разные сигналы дома в понятный сценарий вместо разрозненной обработки каждого события.", approach: "Разделить систему на модули датчиков, обработки и уведомлений, сохраняя реакции понятными и проверяемыми.", outcome: "Учебное исследование сенсорики и домашней автоматизации, а не сертифицированная система безопасности.", tags: ["Датчики", "Домашняя автоматизация", "Встроенные системы"] },
        { number: "05", name: "Робот с автономной навигацией", category: "Робототехника · Движение и управление", summary: "Робототехнический эксперимент по перемещению в заданной среде с использованием данных датчиков для навигационных решений.", challenge: "Научить робота обнаруживать препятствия и менять маршрут, а не только выполнять фиксированную последовательность движений.", approach: "Связать показания датчиков с логикой управления, определяющей продолжение движения, остановку или смену направления.", outcome: "Учебный проект о связи сенсорики, принятия решений и управления движением.", tags: ["Робототехника", "Навигация", "Управление"] }
      ],
      noteTitle: "От идеи к следующей версии", note: "Эти проекты отражают обучение и прототипирование. Фотографии сборки, схемы и подробные результаты будут добавлены после проверки исходных материалов."
    },
    experience: {
      eyebrow: "ОБУЧЕНИЕ И ОПЫТ", title: "Учиться на практике и развиваться дальше.",
      intro: "Путь, сформированный проектами в робототехнике и конкурсами, который продолжается подготовительным обучением в России и самостоятельной разработкой цифровых продуктов.",
      timeline: [
        { date: "2019", achievementSlug: "school-creativity-award", title: "Награда за творчество — школьный конкурс", description: "Отмечена творческая инициатива в рамках школьных мероприятий." },
        { date: "2020", achievementSlug: "national-virtual-robotics-ai-championship", title: "Первое место — Национальный виртуальный чемпионат по робототехнике и ИИ", description: "Участие в команде из восьми человек; чемпионат проходил с 28 ноября по 17 декабря 2020 года." },
        { date: "2020", achievementSlug: "aden-governorate-robotics-ai-award", title: "Награда за достижения — конкурс робототехники и ИИ в провинции Аден", description: "Признание участия и достижений в области робототехники и искусственного интеллекта." },
        { date: "2026–настоящее время", achievementSlug: null, title: "Подготовительное обучение и самостоятельная разработка", description: "Продолжение подготовительного обучения в России и подготовка к дальнейшему изучению мехатроники, робототехники и интеллектуальных систем, а также разработка собственных программных проектов." }
      ],
      skillsTitle: "Направления развития", skills: ["Робототехника и механические системы", "Arduino и основы электроники", "Решение задач и прототипирование", "Применение искусственного интеллекта", "Веб-разработка и цифровые продукты", "Дизайн и пользовательский опыт"],
      note: "Даты и описания кратко отражают учебные конкурсы и награды. Это не трудовой стаж и не профессиональная сертификация."
    },
    contact: {
      eyebrow: "НАЧНЁМ ОБЩЕНИЕ", title: "Есть идея или проект? Буду рад обсудить.",
      intro: "Для технического сотрудничества, обсуждения проектов или обмена идеями об инженерии и цифровых продуктах напишите мне по электронной почте или через GitHub.",
      emailLabel: "Электронная почта", githubLabel: "Код и проекты", emailAction: "Написать письмо", githubAction: "Открыть GitHub",
      response: "Кратко представьтесь, укажите тему обращения и добавьте полезные ссылки или детали.",
      availability: "Открыт для вопросов и подходящих предложений о сотрудничестве."
    },
    nav: { home: "Главная", about: "Обо мне", projects: "Проекты", experience: "Путь", contact: "Контакты" },
    footer: "Пространство любознательности, мастерства и постоянного развития."
  }
} as const;

export type PortfolioLocale = keyof typeof portfolio;
