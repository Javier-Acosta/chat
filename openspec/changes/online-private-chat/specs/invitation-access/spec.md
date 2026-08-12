## ADDED Requirements

### Requirement: Invitation-only account activation
The system SHALL allow a person to create an account only by redeeming an active, unexpired, unused invitation issued for that person's email address.

#### Scenario: Invited person activates an account
- **WHEN** a person opens a valid invitation link, supplies the invited email address and a valid password
- **THEN** the system creates the account, marks the invitation as used, and starts an authenticated session

#### Scenario: Invalid invitation cannot create an account
- **WHEN** a person attempts to redeem an expired, revoked, used, unknown, or email-mismatched invitation
- **THEN** the system rejects the activation and does not create an account

### Requirement: Administrator invitation management
The system SHALL allow an authenticated administrator to create, view, and revoke invitations for email addresses.

#### Scenario: Administrator creates an invitation
- **WHEN** an administrator submits a valid email address and expiration time
- **THEN** the system creates one pending invitation with a single-use redemption link and shows the administrator the link or delivery result

#### Scenario: Administrator revokes a pending invitation
- **WHEN** an administrator revokes a pending invitation
- **THEN** the system prevents the invitation from being redeemed thereafter

### Requirement: Authenticated private sessions
The system SHALL require an authenticated session for all chat and invitation-management operations, except invitation redemption and sign-in.

#### Scenario: Unauthenticated visitor requests private data
- **WHEN** a visitor without a valid session requests a conversation, message, or invitation-management operation
- **THEN** the system denies the request and does not disclose private data

#### Scenario: User signs out
- **WHEN** an authenticated user signs out
- **THEN** the system invalidates the local session and requires authentication before private data is shown again

### Requirement: Administrator account deactivation
The system SHALL allow an authenticated administrator to deactivate an existing non-administrator account. A deactivated account SHALL be denied new and existing authenticated access to private application data.

#### Scenario: Administrator deactivates an account
- **WHEN** an administrator deactivates an active non-administrator account
- **THEN** the system revokes that account's active sessions and prevents it from starting a new authenticated session

#### Scenario: Deactivated user attempts a private operation
- **WHEN** a deactivated account uses an existing session to request a private operation
- **THEN** the system denies the request and requires account reactivation before access can resume

### Requirement: Account identity is independent of network location
The system SHALL identify an authenticated person by their account, not by IP address, browser storage, or a registered computer.

#### Scenario: User signs in from another network
- **WHEN** an active user signs in from a different browser or network
- **THEN** the system presents that user's authorized conversations without requiring computer registration
