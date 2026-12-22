// Skills, tools and languages that adverts name, with the other ways of writing them. The first one of
// a line is shown. "~" marks what nearly every advert asks for and few people can prove.
const LIST = `
Excel|Microsoft Excel|MS Excel|spreadsheets
PowerPoint
Microsoft Word|MS Word
Microsoft Office|MS Office|Office 365|Microsoft 365
Google Sheets
Google Workspace
SAP
Salesforce
HubSpot
CRM|customer relationship management
ERP
Power BI
Tableau
Jira
Confluence
Notion
Asana
Trello
project management|project manager|managing projects
stakeholder management|stakeholder engagement
change management
risk management|risk assessment
account management
product management
programme management|program management
people management|line management|staff management|managing people
budget planning|budget management|budgeting|budget responsibility|managing budgets
forecasting
procurement|purchasing
contract negotiation|negotiation|negotiating|negotiation skills
business development
lead generation
cold calling
B2B
B2C
e-commerce|ecommerce|online retail
SEO|search engine optimisation|search engine optimization
Google Ads|PPC|paid search
content marketing
copywriting
social media|social media marketing
email marketing
market research
brand management
event management|event planning|organising events|organizing events
public relations
Google Analytics
data analysis|data analytics|analysing data|analyzing data
reporting
accounting|accountancy
bookkeeping
payroll
invoicing
accounts payable
accounts receivable
IFRS
GAAP
auditing|audits
Xero
QuickBooks
DATEV
compliance
data protection|GDPR|data privacy
KYC
anti-money laundering|AML
JavaScript|JS
TypeScript
React|React.js|ReactJS
Angular
Vue.js|Vue
Next.js|NextJS
Node.js|NodeJS
Python
Java
Kotlin
Swift
C#
.NET
C++
Golang
Ruby on Rails
PHP
Laravel
Symfony
SQL
PostgreSQL|Postgres
MySQL
MongoDB
Redis
GraphQL
REST APIs|REST API|RESTful APIs
HTML
CSS
Tailwind
Docker
Kubernetes|k8s
AWS|Amazon Web Services
Azure
Google Cloud|GCP
Terraform
Ansible
Linux
Git
GitHub
GitLab
CI/CD|continuous integration|continuous delivery
DevOps
Agile
Scrum
Kanban
test automation|automated testing|automated tests
unit testing|unit tests
Cypress
Playwright
Selenium
machine learning
deep learning
data science
data engineering
ETL
Apache Spark
Airflow
Kafka
microservices
cyber security|cybersecurity|information security
penetration testing
Active Directory
Windows Server
technical support|IT support|helpdesk|help desk
WordPress
Shopify
accessibility|WCAG
UX design|user experience|UX
UI design|user interface design|interface design
user research|user interviews
usability testing|usability tests
wireframing|wireframes
prototyping|prototypes
design systems|design system
Figma
Adobe XD
Photoshop|Adobe Photoshop
Illustrator|Adobe Illustrator
InDesign|Adobe InDesign
After Effects
Premiere Pro
Creative Cloud|Creative Suite
Blender
AutoCAD
Revit
SolidWorks
CAD
BIM
3D modelling|3D modeling
customer service|customer support|customer care
complaint handling|complaints handling|handling complaints
queue management
inventory management|stock management|stock control|inventory control
inventory databases|inventory database
barcode labelling|barcode labeling|barcoding
warehousing|warehouse
logistics
supply chain|supply chain management
forklift licence|forklift license|forklift
order picking
staff rotas|rota planning|rotas|rostering|shift planning|staff scheduling
staff training|training staff
coaching
mentoring
recruitment|recruiting|talent acquisition
onboarding
employee relations
human resources
first aid|first aider
health and safety|occupational safety
food hygiene|food safety|HACCP
cash handling
merchandising|visual merchandising
housekeeping
front desk|reception desk
driving licence|driver's license|driving license|driver's licence
lean management
Six Sigma
ISO 9001
quality assurance|quality management
quality control
preventive maintenance
welding
CNC
PLC
electrical installation
plumbing
carpentry
patient care
medication administration|administering medication
nursing
care planning|care plans
wound care
infection control
safeguarding
patient records|clinical documentation
phlebotomy
triage
teaching
lesson planning
classroom management
curriculum development
special educational needs
childcare
social work
counselling|counseling
case management
English
German
French
Spanish
Italian
Portuguese
Dutch
Polish
Russian
Ukrainian
Arabic
Turkish
Mandarin
Japanese
Korean
Hindi
~communication skills|communication
~teamwork|team player
~leadership|leadership skills
~problem solving|problem-solving skills
~time management
~attention to detail|eye for detail
~organisational skills|organizational skills
~presentation skills
~analytical skills|analytical thinking
~conflict resolution|conflict management
~critical thinking
`;

export interface Skill {
  names: string[];
  common: boolean;
}

export const SKILLS: readonly Skill[] = LIST.trim()
  .split("\n")
  .map((line) => ({ common: line.startsWith("~"), names: line.replace(/^~/, "").split("|") }));
