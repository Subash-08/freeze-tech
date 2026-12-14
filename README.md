# Freeze Tech billing

## First run

1. Use Node.js 20.19 or later and run `npm install`.
2. Copy [.env.example](.env.example) to `.env.local` if it does not already exist. If `AUTH_SECRET` is empty, generate a session secret with the command below and paste the output into that field. Keep `AUTH_URL` set to the exact origin you use to access the app.

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
   ```

3. Set `MONGODB_URI` to the MongoDB Atlas driver connection URL and `MONGODB_DB` to `freeze-tech` in `.env.local`. The database user needs read and write access to that database, including permission to create indexes. Allow the app host’s IP address in Atlas Network Access.
4. Set `OWNER_EMAIL` and `OWNER_PASSWORD` in `.env.local`. Use your email and a unique password of at least 12 characters. Run `npm run create-account`. The script stores a password hash. Running the command again with an existing email preserves that account and its password. You can remove `OWNER_PASSWORD` from `.env.local` after account creation. To use a private JSON file, pass it explicitly with `npm run create-account -- path-to-file.json`. [Example account file](account.example.json)
5. Run `npm run dev` and open [the local workspace](http://127.0.0.1:3000). Sign in with the account you created.
6. In **Settings**, confirm the prefilled Freeze Tech details, enter your GSTIN and bank details, and save. An optional UPI ID creates the bank section’s payment QR.

Run `npm test`, `npm run typecheck`, and `npm run build` to verify the app. Run `npm start` after a successful build to use the production server locally.

## Billing workflow

- **Invoices** lets you enter document, customer, shipping, and line-item details manually. For each item, enter the unit price and GST rate, then choose whether the price includes or excludes GST. Inclusive prices are split into taxable value and GST, and the entered line total is preserved. Local tax components are rounded independently to the nearest paise per line. Existing items without a price type use excluding GST.
- **Settings → Invoice numbering** lets you enable automatic numbering, choose a prefix, and set the first serial for each financial year. Drafts receive the official serial when issued. Manual numbering is the default for an existing workspace.
- **Save draft** lets you reopen and edit an invoice. **Issue invoice** locks it and saves the supplier and bank details with the record. Choose **Download PDF** on an invoice to get an A4 file, or **Print** to use the system print dialog.
- **Quotations** can be saved, edited, and printed. **Reports** shows the taxable value, GST breakdown, and totals for issued invoices in the selected date range.

## Storage

Each account created by the script has access to the same Freeze Tech billing workspace. The app listens on loopback by default. Accounts, settings, invoices, quotations, and sign-in attempt limits are stored in the database selected by `MONGODB_DB`. Reports read from the issued invoices in that database.

PDF downloads use Playwright Chromium and the invoice print layout. On Windows the app also detects Chrome or Edge in their standard install locations. To install the bundled browser on another host, run `npx playwright install chromium`, or set `PDF_BROWSER_PATH` to an installed Chromium executable.
