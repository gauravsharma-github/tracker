// Ready-made roadmaps. Each phase is a list of steps that can run in parallel; each step has chapters.
// `match`: words that link a step to one of your existing projects by name (case-insensitive) when the roadmap is created.
(function (TI) {
  const S = (title, chapters, match = [], note = '') => ({ title, chapters, match, note });
  TI.roadmapTemplates = [
    {
      key: 'salesforce-architect', name: 'Salesforce Architect', color: '#1B96FF', tags: ['Salesforce'],
      description: 'From admin fundamentals to architect-level design: build the platform base, then development, then integration, security and data at scale.',
      phases: [
        [S('Salesforce Administrator', ['Org setup and security basics', 'Objects, fields and relationships', 'Users, profiles and permission sets', 'Reports and dashboards', 'Flows and automation'], ['admin', 'administrator'])],
        [S('Platform App Builder', ['Data modelling', 'Lightning App Builder', 'Business logic and process automation', 'App deployment'], ['app builder']),
          S('Data management', ['Data import and export', 'Duplicate and matching rules', 'Data quality'], ['data management', 'data cloud'])],
        [S('Apex development', ['Apex basics and collections', 'SOQL and SOSL', 'Triggers and trigger frameworks', 'Asynchronous Apex', 'Testing and governor limits'], ['apex']),
          S('Lightning Web Components', ['LWC fundamentals', 'Data with Lightning Data Service and Apex', 'Component communication', 'Testing with Jest'], ['lwc', 'lightning web'])],
        [S('Integration', ['REST and SOAP APIs', 'Platform Events and Change Data Capture', 'Named credentials and auth', 'Integration patterns'], ['integration']),
          S('Sharing and security', ['Org-wide defaults and role hierarchy', 'Sharing rules and Apex sharing', 'Field and object security', 'Shield and encryption basics'], ['sharing', 'security'])],
        [S('Data architecture', ['Large data volumes', 'Data modelling at scale', 'Master data management', 'Archiving and migration'], ['data architect']),
          S('Identity and access', ['SSO and SAML', 'OAuth flows', 'Communities / Experience Cloud identity'], ['identity'])],
        [S('Application and system architecture', ['Solution design trade-offs', 'Development lifecycle and DevOps', 'Governance and environment strategy', 'Mobile and performance'], ['architect', 'cta'])],
      ],
    },
    {
      key: 'genai-engineer', name: 'Generative AI Engineer', color: '#EC4899', tags: ['Generative AI', 'Python', 'ML'],
      description: 'Python and ML foundations, then how LLMs work, then building real LLM applications and running them in production.',
      phases: [
        [S('Python for AI', ['Python core and data structures', 'NumPy and pandas', 'Working with APIs and JSON', 'Virtual environments and packaging'], ['python']),
          S('Maths refresher', ['Linear algebra basics', 'Probability and statistics', 'Gradients and optimisation'], ['math'])],
        [S('Machine learning foundations', ['Supervised vs unsupervised learning', 'Model evaluation and metrics', 'Overfitting and regularisation', 'scikit-learn workflow'], ['machine learning', ' ml'])],
        [S('Deep learning and transformers', ['Neural networks and backprop', 'Embeddings', 'Attention and the transformer', 'Tokenisation'], ['deep learning', 'transformer'])],
        [S('Building LLM applications', ['Prompt engineering', 'Structured output and tool use', 'Embeddings and vector databases', 'Retrieval-augmented generation (RAG)'], ['llm', 'rag', 'generative']),
          S('Claude API', ['Messages API basics', 'Tool use', 'Vision and PDFs', 'Prompt caching and batches'], ['claude'])],
        [S('Fine-tuning and evaluation', ['When to fine-tune vs prompt', 'Evaluation sets and metrics', 'LLM-as-judge', 'Safety and red-teaming basics'], ['eval', 'fine-tun'])],
        [S('Deploying LLM systems', ['Latency, cost and caching', 'Monitoring and observability', 'Guardrails', 'Serving and scaling'], ['llmops', 'deploy'])],
      ],
    },
    {
      key: 'agentic-ai', name: 'Agentic AI', color: '#14B8A6', tags: ['Agentic AI', 'Generative AI'],
      description: 'From LLM basics to agents that plan, use tools and work together – and how to test and ship them safely.',
      phases: [
        [S('Python and APIs', ['Async Python', 'HTTP APIs and auth', 'JSON schemas'], ['python']),
          S('LLM fundamentals', ['Prompting patterns', 'Context windows and tokens', 'Structured output'], ['llm'])],
        [S('Tool use and function calling', ['Defining tools', 'Tool-call loops', 'Error handling and retries'], ['tool']),
          S('Model Context Protocol (MCP)', ['MCP concepts: servers, tools, resources', 'Building an MCP server', 'Connecting MCP to clients'], ['mcp'])],
        [S('Agent frameworks', ['Claude Agent SDK', 'LangGraph', 'Choosing a framework vs plain code'], ['agent sdk', 'langgraph', 'agent'])],
        [S('Planning, memory and multi-agent', ['Planning and reflection', 'Short- and long-term memory', 'Multi-agent patterns', 'Human-in-the-loop'], ['multi-agent', 'memory'])],
        [S('Evaluating and shipping agents', ['Agent evals and benchmarks', 'Tracing and observability', 'Safety, permissions and sandboxing', 'Cost control'], ['eval'])],
      ],
    },
    {
      key: 'claude-mastery', name: 'Claude', color: '#D97757', tags: ['Claude', 'Generative AI'],
      description: 'Use Claude well as a person, then build with it: the API, Claude Code, MCP and agents.',
      phases: [
        [S('Using Claude well', ['Prompting and examples', 'Projects and files', 'Artifacts', 'Research and web search'], ['claude'])],
        [S('Claude API', ['Messages API', 'Tool use', 'Vision and PDFs', 'Streaming'], ['claude api']),
          S('Cost and speed', ['Prompt caching', 'Batch processing', 'Choosing a model'], ['caching'])],
        [S('Claude Code', ['Setup and workflows', 'CLAUDE.md and memory', 'Skills and hooks', 'Working on real repos'], ['claude code'])],
        [S('MCP servers', ['Using existing MCP servers', 'Writing your own server', 'Security and permissions'], ['mcp']),
          S('Claude Agent SDK', ['Agents and subagents', 'Tools and permissions', 'Deploying an agent'], ['agent sdk'])],
        [S('Evaluation and safety', ['Writing evals', 'Prompt testing', 'Guardrails'], ['eval'])],
      ],
    },
    {
      key: 'python-developer', name: 'Python Developer', color: '#E5B93A', tags: ['Python', 'Programming'],
      description: 'Core Python to production-ready services.',
      phases: [
        [S('Prerequisites', ['Linux command line', 'Git and GitHub', 'Editors and debugging'], ['prereq', 'linux', 'git'])],
        [S('Python core', ['Syntax, types and control flow', 'Functions and modules', 'Collections and comprehensions', 'Errors and files'], ['python'])],
        [S('Intermediate Python', ['OOP and dataclasses', 'Iterators, generators and decorators', 'Standard library tour', 'Type hints'], ['python']),
          S('Testing', ['pytest basics', 'Fixtures and mocking', 'Test-driven development'], ['test'])],
        [S('Data and databases', ['SQL fundamentals', 'pandas', 'ORMs (SQLAlchemy)'], ['sql', 'pandas', 'data']),
          S('Web and APIs', ['HTTP and REST', 'FastAPI', 'Auth and validation'], ['fastapi', 'flask', 'django', 'api'])],
        [S('Shipping', ['Packaging', 'Docker', 'CI/CD', 'Logging and monitoring'], ['docker', 'devops', 'deploy'])],
      ],
    },
    {
      key: 'prerequisites', name: 'Prerequisites', color: '#64748B', tags: ['Prerequisites'],
      description: 'Foundations most tech roles assume – learn them side by side.',
      phases: [
        [S('Linux', ['Files, permissions and processes', 'Shell scripting', 'Package managers', 'SSH'], ['linux']),
          S('Networking', ['OSI and TCP/IP', 'DNS and HTTP(S)', 'Ports, firewalls and proxies', 'Load balancers'], ['network']),
          S('Git', ['Commits and branches', 'Merging and rebasing', 'Pull requests'], ['git'])],
        [S('SQL and databases', ['Queries and joins', 'Indexes', 'Transactions'], ['sql', 'database']),
          S('Cloud basics', ['Compute, storage and networking', 'IAM', 'Pricing basics'], ['cloud', 'aws', 'azure', 'gcp'])],
        [S('Security basics', ['Authentication vs authorisation', 'OWASP Top 10', 'Secrets management'], ['security'])],
      ],
    },
    {
      key: 'siebel-to-salesforce', name: 'Siebel to Salesforce', color: '#E0663A', tags: ['Siebel', 'Salesforce'],
      description: 'Use Siebel experience as a bridge into Salesforce CRM work.',
      phases: [
        [S('Siebel refresher', ['Siebel architecture', 'Business components and objects', 'EAI and integration', 'Open UI'], ['siebel']),
          S('Salesforce basics', ['Data model and objects', 'Security model', 'Automation with Flow'], ['salesforce', 'admin'])],
        [S('Mapping Siebel to Salesforce', ['Accounts, contacts and households', 'Business services vs Apex / Flow', 'Workflow and assignment rules', 'UI: applets vs Lightning'], ['mapping'])],
        [S('Migration', ['Data migration strategy', 'Cut-over planning', 'Coexistence and integration'], ['migration'])],
      ],
    },
    {
      key: 'pega-architect', name: 'Pega System Architect', color: '#2E8BC0', tags: ['Pega'],
      description: 'CSA → CSSA → LSA.',
      phases: [
        [S('Pega CSA', ['Case life cycle', 'Data modelling', 'UI and views', 'Decisioning basics'], ['csa', 'pega'])],
        [S('Pega CSSA', ['Application design', 'Integration', 'Security', 'Performance'], ['cssa'])],
        [S('Pega LSA', ['Enterprise architecture', 'Deployment and DevOps', 'Governance'], ['lsa'])],
      ],
    },
  ];
})(window.TI);
