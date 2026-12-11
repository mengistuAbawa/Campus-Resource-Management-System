# Phase 1 User Manual

## Registering

Open the client and choose **Create an account**. Enter your name, campus email, optional phone and department, and a strong password. Registration assigns the Student role automatically. The application displays the pending state; the account cannot sign in until an administrator approves it.

## Signing in and signing out

Use the campus email and password on the sign-in page. Pending, rejected, and suspended accounts are not allowed to sign in and are shown their corresponding status message. Approved users are routed to their role dashboard. Use **Sign out** to revoke the current refresh session.

## Administrator approvals

Super Admin and Campus Admin users can open **Approvals**. Search by applicant name, email, or department. Choose **Approve** or **Reject**; an optional reason is stored and included in the user's status notification. Administrators cannot decide their own pending request.

## User directory and profile

Administrators can search accounts and filter by status in **User management**. All users can update their own name and phone in **My profile**. Email and role are not editable through the profile form.

## Notifications

Open the bell in the top navigation to review account approval and status updates. Unread items are marked with an indicator; use the check button to mark an item as read.

## Password recovery

Choose **Forgot password?**, enter the account email, and follow the emailed reset link. Reset links are single-use and expire after the configured `PASSWORD_RESET_MINUTES`. During local development, the server prints the reset URL to its console because no email is sent. Configure SMTP before production use.