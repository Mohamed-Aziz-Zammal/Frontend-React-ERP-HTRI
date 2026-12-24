# HTRI ERP - Frontend Instructions
 
## 1. Overview
 
React web app for HTRI ERP, a Tunisian logistics and transport
company. The backend is Django REST Framework in ../HTRI_ERP.
 
Stack: React, TypeScript, Vite.
This folder is its own Git repository.
 
## 2. Source of Truth
 
- Read ../HTRI_ERP/docs/PROJECT_REFERENCE.md and the backend
  urls, serializers and permissions before building a screen.
- Never invent endpoints, fields, statuses or roles.
- If the API is missing something, stop and report it.
  Do not modify the backend from a frontend task.
 
## 3. API and Authentication
 
- API base path: /api/v1/ (relative URLs only).
- In development, use the Vite proxy to http://127.0.0.1:8000
  with changeOrigin false, so Django's CSRF origin check passes.
  Do not add CORS.
- Django session authentication. Send the csrftoken cookie value
  in the X-CSRFToken header on POST, PUT, PATCH and DELETE.
- Never store passwords or tokens in localStorage or sessionStorage.
- Auth endpoints: check that they exist in the backend before use.
- Keep all HTTP calls in one API client module.
 
## 4. Roles
 
- Read roles and is_superuser from GET /api/v1/me/.
- Roles: data_entry, planner, dispatcher, fleet_manager.
- Hide what a role cannot use. The backend remains the only
  real permission check.
 
## 5. Data Rules
 
- Lists are paginated: count, next, previous, results (25 per page).
- Decimals arrive as strings. Never use floats to calculate money,
  liters or quantities, and do not recalculate backend values.
- Show dates in the Africa/Tunis timezone. Currency is TND,
  3 decimals. No VAT or accounting rules.
- Handle loading, empty, 403, 404, 400 (field errors and
  non_field_errors) and network error states.
 
## 6. Code Standards
 
- English identifiers and comments.
- French user-facing labels and messages.
- Small reusable components, one folder per business module.
- Do not add dependencies without approval.
 
## 7. Verification
 
Before completing a task, run the type check and build scripts
defined in package.json, and tests or lint if they exist.
Report the real output. Never claim a check passed without running it.
 
## 8. Working Method
 
- One small task at a time.
- Show the plan and file list, then wait for approval.
- Inspect git status before editing.
- Never commit or push automatically.
- Never commit .env files or secrets.
 