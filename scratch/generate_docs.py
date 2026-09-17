import os
from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.style import WD_STYLE_TYPE

def create_english_doc():
    doc = Document()
    
    # Title
    title = doc.add_heading('Direct Jobs KW App - Application Overview & Features', 0)
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    
    # Section: Description & Explanations
    doc.add_heading('1. App Description & Explanations', level=1)
    doc.add_paragraph(
        "Direct Jobs KW App is a comprehensive, cross-platform mobile application tailored for the Kuwaiti market. "
        "Built with Expo and React Native, it serves as a dynamic bridge between job seekers and companies or entrepreneurs. "
        "Most importantly, the application provides a direct, transparent environment for discovering career opportunities, "
        "completely eliminating the need for exploitative middlemen—such as unregulated recruitment individuals and offices—"
        "who often take advantage of job seekers. By directly connecting the two parties, the app manages the end-to-end recruitment process effectively and ethically."
    )
    
    # Section: Main Goals and Problems Solved
    doc.add_heading('2. Main Goals and Problems Solved', level=1)
    goals = doc.add_paragraph()
    goals.add_run("Goals:\n").bold = True
    goals.add_run(
        "• To empower professionals by providing personalized job recommendations based on their experience and interests.\n"
        "• To streamline the hiring process for companies, from small businesses to large enterprises.\n"
        "• To foster direct and transparent communication between employers and candidates without any intermediaries."
    )
    
    problems = doc.add_paragraph()
    problems.add_run("Problems Solved:\n").bold = True
    problems.add_run(
        "• Eradicates the exploitation of job seekers by greedy middlemen and informal recruitment offices by ensuring direct connections to employers.\n"
        "• Reduces the friction and time-to-hire in traditional recruitment cycles.\n"
        "• Eliminates the gap between mass hiring needs and the available talent pool.\n"
        "• Centralizes application tracking, preventing lost or ignored applications."
    )
    
    # Section: Features by Priority
    doc.add_heading('3. Features & Use (By Priority)', level=1)
    
    # Priority 1: Mass Vacancies Notification
    p1 = doc.add_heading('Priority 1: Mass Vacancies Notification (For Big Companies)', level=2)
    doc.add_paragraph(
        "Problem Solved: Large enterprises often face the daunting task of filling mass vacancies (e.g., retail expansions, "
        "large-scale projects) in a short time. Traditional job boards require passive waiting for candidates to apply, "
        "which is inefficient and slow."
    )
    doc.add_paragraph(
        "How it Works: This premium feature empowers big companies to push targeted mass notifications directly to the smartphones "
        "of relevant app users. When users tap the notification, they are instantly directed to apply for these specific roles. "
        "The company can then browse, filter, and shortlist the influx of applicants through a dedicated dashboard."
    )
    doc.add_paragraph(
        "Benefit: Drastically accelerates the mass-hiring timeline, guarantees high visibility among active job seekers, "
        "and organizes bulk applications into a manageable, structured format."
    )
    
    # Priority 2: Direct Chat Feature
    doc.add_heading('Priority 2: Direct Chat System', level=2)
    doc.add_paragraph(
        "Enables instant, secure messaging between employers and candidates. "
        "This facilitates quick interviews, clarifications on job requirements, and faster offer negotiations without leaving the app, bypassing any need for a middleman."
    )
    
    # Priority 3: Smart Application Tracking
    doc.add_heading('Priority 3: Smart Application Tracking', level=2)
    doc.add_paragraph(
        "Job seekers can apply with a single tap and track their application status (e.g., Pending, Reviewed, Shortlisted) "
        "in real-time, providing transparency and reducing candidate anxiety."
    )
    
    # Priority 4: Application Pinning (For Job Seekers)
    doc.add_heading('Priority 4: Application Pinning', level=2)
    doc.add_paragraph(
        "Job seekers can pay to pin their application or profile at the top of the profession list. "
        "This premium feature allows candidates to prioritize their applications, ensuring they are seen first by employers among tens of other applications in the same profession category."
    )

    # Priority 5: Dual Account Profiles (Companies & Job Seekers)
    doc.add_heading('Priority 5: Dual Account Profiles', level=2)
    doc.add_paragraph(
        "Distinct onboarding and dashboards for Companies/Entrepreneurs and Job Seekers, ensuring tailored experiences and "
        "relevant tools for each user type."
    )
    
    # Priority 6: Sector-Based Search & Filtering
    doc.add_heading('Priority 6: Advanced Search & Filtering', level=2)
    doc.add_paragraph(
        "Users can filter jobs by sectors, locations, and roles, ensuring they only see opportunities that match their exact skills."
    )

    doc.save('Direct_Jobs_KW_App_Overview_EN_v2.docx')

def create_arabic_doc():
    doc = Document()
    
    # Title
    title = doc.add_heading('دايركت جوبز - نظرة عامة والمميزات', 0)
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    
    # Section: Description & Explanations
    doc.add_heading('1. وصف التطبيق وشرحه', level=1)
    doc.add_paragraph(
        "تطبيق دايركت جوبز هو تطبيق شامل يعمل على مختلف المنصات، مخصص للسوق الكويتي. "
        "يعمل التطبيق كجسر مباشر وفعال بين الباحثين عن عمل والشركات أو أصحاب العمل الحر. "
        "من أهم ما يميز التطبيق هو توفير بيئة عمل شفافة تقضي تماماً على الحاجة للوسطاء -مثل الأفراد ومكاتب التوظيف غير المنظمة- "
        "الذين غالباً ما يستغلون الباحثين عن عمل. من خلال الربط المباشر بين الطرفين، يضمن التطبيق إدارة عملية التوظيف من البداية إلى النهاية بكفاءة عالية وبطريقة أخلاقية."
    )
    
    # Section: Main Goals and Problems Solved
    doc.add_heading('2. الأهداف الرئيسية والمشاكل التي يحلها', level=1)
    goals = doc.add_paragraph()
    goals.add_run("الأهداف:\n").bold = True
    goals.add_run(
        "• تمكين المهنيين من خلال تقديم توصيات وظيفية مخصصة بناءً على خبراتهم واهتماماتهم.\n"
        "• تبسيط عملية التوظيف للشركات، بدءاً من الشركات الصغيرة وصولاً إلى المؤسسات الكبرى.\n"
        "• تعزيز التواصل المباشر والشفاف بين أصحاب العمل والمرشحين دون وجود أي وسطاء."
    )
    
    problems = doc.add_paragraph()
    problems.add_run("المشاكل التي يحلها:\n").bold = True
    problems.add_run(
        "• القضاء على استغلال الباحثين عن عمل من قبل الوسطاء الجشعين ومكاتب التوظيف من خلال ضمان التواصل المباشر مع أصحاب العمل.\n"
        "• يقلل من الاحتكاك والوقت المستغرق في دورات التوظيف التقليدية.\n"
        "• يسد الفجوة بين احتياجات التوظيف الجماعي وتوفر الكفاءات.\n"
        "• يركز تتبع الطلبات في مكان واحد، مما يمنع ضياع أو تجاهل السير الذاتية."
    )
    
    # Section: Features by Priority
    doc.add_heading('3. المميزات والاستخدام (حسب الأولوية)', level=1)
    
    # Priority 1: Mass Vacancies Notification
    doc.add_heading('الأولوية الأولى: ميزة إشعارات التوظيف الجماعي (للشركات الكبرى)', level=2)
    doc.add_paragraph(
        "المشكلة التي تحلها: غالباً ما تواجه المؤسسات الكبرى تحدياً كبيراً في ملء الشواغر الجماعية (مثل توسعات التجزئة أو المشاريع الكبرى) في وقت قصير. "
        "الاعتماد على لوحات الوظائف التقليدية يتطلب انتظاراً سلبياً لتقديم المرشحين، وهو أمر بطيء وغير فعال."
    )
    doc.add_paragraph(
        "كيف تعمل الميزة: تتيح هذه الميزة المميزة للشركات الكبرى إرسال إشعارات جماعية مستهدفة مباشرة إلى هواتف مستخدمي التطبيق المعنيين. "
        "عندما ينقر المستخدمون على الإشعار، يتم توجيههم فوراً للتقديم على هذه الأدوار المحددة. "
        "بعد ذلك، يمكن للشركة تصفح وتصفية وفرز سيل المتقدمين من خلال لوحة تحكم مخصصة."
    )
    doc.add_paragraph(
        "الفائدة: تسرع بشكل كبير من الجدول الزمني للتوظيف الجماعي، وتضمن رؤية عالية بين الباحثين عن عمل النشطين، "
        "وتنظم الطلبات الجماعية في تنسيق مهيكل يسهل إدارته."
    )
    
    # Priority 2: Direct Chat Feature
    doc.add_heading('الأولوية الثانية: نظام المحادثة المباشرة (Chat)', level=2)
    doc.add_paragraph(
        "يتيح المراسلة الفورية والآمنة بين أصحاب العمل والمرشحين. "
        "هذا يسهل إجراء المقابلات السريعة، وتوضيح متطلبات الوظيفة، وتسريع التفاوض على العروض دون الحاجة لمغادرة التطبيق أو اللجوء لأي وسيط."
    )
    
    # Priority 3: Smart Application Tracking
    doc.add_heading('الأولوية الثالثة: التتبع الذكي للطلبات', level=2)
    doc.add_paragraph(
        "يمكن للباحثين عن عمل التقديم بنقرة واحدة وتتبع حالة طلباتهم (مثل: قيد الانتظار، تمت المراجعة، في القائمة المختصرة) "
        "في الوقت الفعلي، مما يوفر الشفافية ويقلل من قلق المرشحين."
    )
    
    # Priority 4: Application Pinning
    doc.add_heading('الأولوية الرابعة: ميزة تثبيت الطلب (للباحثين عن عمل)', level=2)
    doc.add_paragraph(
        "يمكن للباحثين عن عمل الدفع لتثبيت طلبهم أو ملفهم الشخصي في أعلى قائمة التخصص. "
        "تتيح هذه الميزة للمرشحين إعطاء الأولوية لطلباتهم، مما يضمن رؤيتها أولاً من قبل أصحاب العمل من بين عشرات الطلبات الأخرى في نفس فئة التخصص."
    )
    
    # Priority 5: Dual Account Profiles (Companies & Job Seekers)
    doc.add_heading('الأولوية الخامسة: ملفات تعريف مزدوجة', level=2)
    doc.add_paragraph(
        "عملية تسجيل دخول ولوحات تحكم منفصلة للشركات/أصحاب العمل الحر وللباحثين عن عمل، مما يضمن تجربة مخصصة وأدوات مناسبة لكل نوع من المستخدمين."
    )
    
    # Priority 6: Sector-Based Search & Filtering
    doc.add_heading('الأولوية السادسة: البحث والتصفية المتقدمة', level=2)
    doc.add_paragraph(
        "يمكن للمستخدمين تصفية الوظائف حسب القطاعات، والمواقع، والأدوار، مما يضمن رؤيتهم فقط للفرص التي تتطابق مع مهاراتهم بدقة."
    )

    doc.save('Direct_Jobs_KW_App_Overview_AR_v2.docx')

if __name__ == "__main__":
    create_english_doc()
    create_arabic_doc()
    print("Documents generated successfully.")
