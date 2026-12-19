# Demo data

All people, emails, payment references and amounts are invented. Nothing here contacts PayU or a bank.

```bash
npm run db:seed        # base data: roles, subjects, grades, 3 courses, policies
npm run db:seed:demo   # this file's data (safe to re-run; refuses to run in production)
```

Every login uses the password in `SEED_PASSWORD` (default `ChangeMe-Dev-Only-1!`, development only).

## Logins
| Role | Email |
|---|---|
| Super admin / Admin / Content editor | superadmin@ / admin@ / editor@example.test |
| Instructors | instructor@, ananya.rao@, kabir.sethi@, isha.menon@example.test |
| Parents | parent@ (two children), meera.iyer@, rahul.verma@, sneha.kulkarni@, farhan.sheikh@example.test |
| Student with a login | student@ and kiaan.verma@example.test (other children are managed by their parent) |

## Courses
Published: Web Builders (HTML/CSS), Robotics Lab, Olympiad Warm-up, Public Speaking for Juniors, Scratch Game Makers, plus the 3 from the base seed. In review: AI Curious (to try the admin publish step). Draft: Creative Comics. Each published course has a batch, a first class and an assignment.

## Payment scenarios (orders `DEMO-ORD-001` to `009`, spread over the last month)
PayU paid with invoice · UPI waiting for admin confirmation · bank transfer confirmed with invoice · UPI rejected · PayU paid then partly refunded · bank transfer with no proof yet · UPI paid with a full refund requested · PayU paid. Log in as admin to see the confirmation queue, refund queue and dashboards; as `parent@example.test` to see receipts.

## Website content
Pages `how-it-works`, `for-parents`, `our-teachers` (built from several section types), 3 blog posts, 2 events, 5 leads at different pipeline stages.

Status: this file and `prisma/seed-demo.ts` type-check, but the seed has not been run against a database yet (no migration could be generated in the build environment).
