const MODULE_ROADMAP = [
  {
    phase: 'Module 1',
    title: 'Frontend Structure & Dashboard Interface',
    status: 'Implemented',
    details:
      'Modular React + TypeScript workspace, Light/Dark theme system, client-side CSV parser, protocol/port summaries, single-flow payload builder, and FastAPI health probe.',
  },
  {
    phase: 'Module 2',
    title: 'Python FastAPI + scikit-learn ML Pipeline',
    status: 'Implemented',
    details:
      'Separate backend directory with FastAPI REST routes, CIC-IDS2017 preprocessing, Random Forest training script, serialized .joblib pipeline, and real inference endpoints.',
  },
  {
    phase: 'Module 3',
    title: 'PostgreSQL / Supabase & Secure Authentication',
    status: 'Implemented',
    details:
      'Supabase email/password authentication, password reset, protected dashboard routes, profiles/scans/scan_results PostgreSQL schema, and strict Row Level Security (RLS).',
  },
  {
    phase: 'Module 4',
    title: 'Integration Testing & Academic Evaluation',
    status: 'Next Step',
    details:
      'End-to-end validation using real held-out CIC-IDS2017 test splits (precision, recall, F1-score, confusion matrix) plus viva demonstration documentation.',
  },
];

export function ArchitectureView() {
  return (
    <div className="space-y-6">
      {/* System Architecture SVG Diagram */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Decoupled Full-Stack Architecture
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Four-layer academic architecture separating UI, REST API, machine learning inference, and relational persistence.
          </p>
        </div>

        <div className="mt-6 overflow-x-auto">
          <svg
            viewBox="0 0 920 190"
            role="img"
            aria-label="CyberShield AI 4-tier architecture diagram: React Frontend to FastAPI Backend to scikit-learn ML Pipeline and PostgreSQL Database"
            className="h-auto w-full min-w-[680px]"
          >
            {/* Tier 1: React Frontend */}
            <rect
              x="12"
              y="28"
              width="196"
              height="130"
              rx="10"
              className="fill-sky-50 stroke-sky-600 dark:fill-sky-950/40 dark:stroke-sky-500"
              strokeWidth="1.5"
            />
            <text
              x="28"
              y="56"
              className="fill-sky-700 dark:fill-sky-300 text-[11px] font-semibold"
              style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
            >
              1. React Frontend
            </text>
            <text
              x="28"
              y="80"
              className="fill-slate-700 dark:fill-slate-300 text-[11px]"
            >
              CSV Upload &amp; Parser
            </text>
            <text
              x="28"
              y="100"
              className="fill-slate-700 dark:fill-slate-300 text-[11px]"
            >
              Flow Table &amp; Filters
            </text>
            <text
              x="28"
              y="120"
              className="fill-slate-700 dark:fill-slate-300 text-[11px]"
            >
              Auth Views (Module 3)
            </text>
            <text
              x="28"
              y="142"
              className="fill-sky-700 dark:fill-sky-400 text-[10px] font-medium"
            >
              Active · Port 3000
            </text>

            {/* Arrow 1 -> 2 */}
            <line
              x1="208"
              y1="93"
              x2="246"
              y2="93"
              className="stroke-slate-400 dark:stroke-slate-500"
              strokeWidth="1.5"
            />
            <polygon
              points="246,88 256,93 246,98"
              className="fill-slate-400 dark:fill-slate-500"
            />

            {/* Tier 2: FastAPI Backend */}
            <rect
              x="256"
              y="28"
              width="196"
              height="130"
              rx="10"
              className="fill-slate-50 stroke-slate-300 dark:fill-slate-950 dark:stroke-slate-700"
              strokeWidth="1.5"
            />
            <text
              x="272"
              y="56"
              className="fill-slate-900 dark:fill-slate-100 text-[11px] font-semibold"
              style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
            >
              2. Python FastAPI
            </text>
            <text
              x="272"
              y="80"
              className="fill-slate-600 dark:fill-slate-400 text-[11px]"
            >
              Pydantic Validation
            </text>
            <text
              x="272"
              y="100"
              className="fill-slate-600 dark:fill-slate-400 text-[11px]"
            >
              JWT Auth Middleware
            </text>
            <text
              x="272"
              y="120"
              className="fill-slate-600 dark:fill-slate-400 text-[11px]"
            >
              CORS &amp; REST Endpoints
            </text>
            <text
              x="272"
              y="142"
              className="fill-amber-600 dark:fill-amber-400 text-[10px] font-medium"
            >
              Module 2 · Port 8001
            </text>

            {/* Arrow 2 -> 3 */}
            <line
              x1="452"
              y1="93"
              x2="490"
              y2="93"
              className="stroke-slate-400 dark:stroke-slate-500"
              strokeWidth="1.5"
            />
            <polygon
              points="490,88 500,93 490,98"
              className="fill-slate-400 dark:fill-slate-500"
            />

            {/* Tier 3: scikit-learn ML */}
            <rect
              x="500"
              y="28"
              width="196"
              height="130"
              rx="10"
              className="fill-slate-50 stroke-slate-300 dark:fill-slate-950 dark:stroke-slate-700"
              strokeWidth="1.5"
            />
            <text
              x="516"
              y="56"
              className="fill-slate-900 dark:fill-slate-100 text-[11px] font-semibold"
              style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
            >
              3. scikit-learn Engine
            </text>
            <text
              x="516"
              y="80"
              className="fill-slate-600 dark:fill-slate-400 text-[11px]"
            >
              Feature Encoding
            </text>
            <text
              x="516"
              y="100"
              className="fill-slate-600 dark:fill-slate-400 text-[11px]"
            >
              Trained Classifier (.joblib)
            </text>
            <text
              x="516"
              y="120"
              className="fill-slate-600 dark:fill-slate-400 text-[11px]"
            >
              Probability Scores
            </text>
            <text
              x="516"
              y="142"
              className="fill-amber-600 dark:fill-amber-400 text-[10px] font-medium"
            >
              Module 2 · Python ML
            </text>

            {/* Arrow 3 -> 4 */}
            <line
              x1="696"
              y1="93"
              x2="734"
              y2="93"
              className="stroke-slate-400 dark:stroke-slate-500"
              strokeWidth="1.5"
            />
            <polygon
              points="734,88 744,93 734,98"
              className="fill-slate-400 dark:fill-slate-500"
            />

            {/* Tier 4: PostgreSQL / Supabase */}
            <rect
              x="744"
              y="28"
              width="164"
              height="130"
              rx="10"
              className="fill-slate-50 stroke-slate-300 dark:fill-slate-950 dark:stroke-slate-700"
              strokeWidth="1.5"
            />
            <text
              x="760"
              y="56"
              className="fill-slate-900 dark:fill-slate-100 text-[11px] font-semibold"
              style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
            >
              4. PostgreSQL
            </text>
            <text
              x="760"
              y="80"
              className="fill-slate-600 dark:fill-slate-400 text-[11px]"
            >
              User Accounts
            </text>
            <text
              x="760"
              y="100"
              className="fill-slate-600 dark:fill-slate-400 text-[11px]"
            >
              Scan History
            </text>
            <text
              x="760"
              y="120"
              className="fill-slate-600 dark:fill-slate-400 text-[11px]"
            >
              Audit Records
            </text>
            <text
              x="760"
              y="142"
              className="fill-slate-500 dark:fill-slate-400 text-[10px] font-medium"
            >
              Module 3 · Supabase/PG
            </text>
          </svg>
        </div>
      </section>

      {/* Modular Project Structure & Roadmap */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Modular Folder Structure
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Organized for readability and step-by-step BCA project demonstration.
          </p>
          <pre className="mt-4 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
{`cybershield-ai/
├── src/                      # Frontend (Module 1)
│   ├── types/traffic.ts      # Shared interfaces
│   ├── utils/csvParser.ts    # CSV parser & stats
│   ├── services/apiClient.ts # FastAPI HTTP client
│   ├── components/
│   │   ├── layout/           # Sidebar & TopBar
│   │   └── views/            # Modular pages
│   └── App.tsx
└── backend/                  # Upcoming (Modules 2–3)
    ├── app/main.py           # FastAPI entry point
    ├── ml/train_model.py     # scikit-learn training
    └── db/database.py        # PostgreSQL / Supabase`}
          </pre>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Incremental Implementation Plan
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Each module is built and tested independently without placeholder results.
          </p>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {MODULE_ROADMAP.map((item) => (
              <div key={item.phase} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-4">
                  <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.phase}: {item.title}
                  </span>
                  <span
                    className={`text-xs font-medium whitespace-nowrap ${
                      item.status === 'Implemented'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : item.status === 'Next Step'
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.details}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
