# LendLoop documentation

Everything about what LendLoop does, how it is built and why. Setup and running instructions are
in the [root README](../README.md).

```txt
docs/
├── README.md                     # This index
├── product/
│   └── prd.md                    # Users, roles, requirements, acceptance criteria
├── architecture/
│   ├── system-overview.md        # Versions, system diagram, principles, repository layout
│   ├── authorization.md          # Clerk + Convex authentication, the rule for every function
│   ├── data-model.md             # Convex tables, fields, indexes
│   └── deployment.md             # Environment variables, demo hosting
├── integrations/
│   └── n8n-automation.md         # Outbox, signed endpoints, the three workflows, failure handling
├── security/
│   └── signing-and-secrets.md    # HMAC scheme, secrets per direction, data minimisation
├── design/
│   └── design-system.md          # Visual language, components, screens, accessibility, copy
├── testing/
│   └── strategy.md               # What the automated tests prove
└── decisions/
    └── README.md                 # Decision records: what was chosen and why
```

## Where to start

| If you want to know…                    | Read                                                              |
| --------------------------------------- | ----------------------------------------------------------------- |
| What the app does and for whom          | [PRD](product/prd.md)                                             |
| How the pieces fit together             | [System overview](architecture/system-overview.md)                |
| Who can do what, and where it's checked | [Authorization](architecture/authorization.md)                    |
| How notifications and reminders work    | [n8n automation](integrations/n8n-automation.md)                  |
| How calls between systems are trusted   | [Signing and secrets](security/signing-and-secrets.md)            |
| How it looks and behaves                | [Design system](design/design-system.md)                          |
| Why a choice was made                   | [Decisions](decisions/README.md)                                  |
