# ExamDesk

The public frontend and illustration come from https://thecommerceclub.netlify.app/. Confirm your rights to reuse these assets before publication. This project has its own API and empty storage. No original accounts, exams or results are included.

## Local development

Use Node 24. Run `npm ci`, `npm test`, then `npm start`. Open http://localhost:4173/setup and enter the temporary setup code printed in the terminal. Local storage resets when the process stops.

## Netlify

Import the GitHub repository on branch main. Use the repository root and the checked-in netlify.toml. The publish directory is public. Netlify installs dependencies and bundles the API function. Set SETUP_CODE to a private random string of 32–64 characters in Netlify environment variables for Functions before deploying. Visit /setup once to create the teacher account with a new password. Remove SETUP_CODE and redeploy after setup. Keep production secrets out of preview deployments.

Use the dashboard CSV template to create a test, publish it and enter the code at /student in another browser. Check the saved result and exports. Data is stored in Netlify Blobs. The server enforces deadlines and counts expired attempts when results are read.

The original teacher manages accounts at `/admin`. Added teachers sign in at `/teacher/login` and only see their own exams. Pause or removal revokes sessions and blocks new attempts while existing students can finish. Removing an account retains its exams and results without reassigning them. Reports load all attempts and shorten long lines. Run a live smoke test, review privacy and retention, and add rate limits before using real student data.
