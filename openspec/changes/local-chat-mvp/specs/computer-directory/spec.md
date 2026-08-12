## ADDED Requirements

### Requirement: Authenticate computer administration
The system SHALL require administrator login before allowing computer configuration changes.

#### Scenario: Administrator opens computer configuration
- **WHEN** an unauthenticated user opens the `Computadoras` section
- **THEN** the system SHALL show an administrator login form before showing create/edit controls

#### Scenario: Administrator logs in successfully
- **WHEN** an administrator submits valid credentials
- **THEN** the system SHALL allow access to computer registration, editing, activation, deactivation, and audit history controls

#### Scenario: Unauthenticated user attempts configuration API
- **WHEN** a request without a valid administrator session attempts to create or update a computer
- **THEN** the system SHALL reject the request

### Requirement: Register destination computers
The system SHALL allow an authenticated administrator to register destination computers with a private IP address, human-friendly alias, sector, and active status.

#### Scenario: Administrator registers a computer
- **WHEN** an authenticated administrator saves a computer with private IP, alias, and sector
- **THEN** the system SHALL store the computer as an available message destination

#### Scenario: Administrator names a computer by location or role
- **WHEN** an authenticated administrator saves a computer with an alias such as `Caja 1`, `Oficina`, or `Consultorio 2`
- **THEN** the system SHALL show that alias anywhere the computer is selected or reviewed

#### Scenario: Administrator omits required identity fields
- **WHEN** an authenticated administrator attempts to save a computer without private IP or alias
- **THEN** the system SHALL reject the registration and show which field is missing

### Requirement: Maintain editable computer identity
The system SHALL allow an authenticated administrator to update a registered computer's IP address, alias, sector, and active status.

#### Scenario: Administrator updates changed IP
- **WHEN** an authenticated administrator edits a computer's private IP address
- **THEN** the system SHALL use the updated IP in future destination lists and history displays

#### Scenario: Administrator deactivates a computer
- **WHEN** an authenticated administrator marks a computer inactive
- **THEN** the system SHALL hide it from normal message sending while preserving its message history

### Requirement: Audit computer configuration changes
The system SHALL keep a history of computer registration and configuration changes.

#### Scenario: Operator creates a computer
- **WHEN** an operator registers a new computer
- **THEN** the system SHALL record an audit event with the action, timestamp, and initial configured fields

#### Scenario: Operator edits computer identity
- **WHEN** an operator changes a computer's private IP, alias, sector, or active status
- **THEN** the system SHALL record an audit event showing the changed fields and timestamp

#### Scenario: Operator reviews computer audit history
- **WHEN** an operator opens a computer's audit history
- **THEN** the system SHALL show prior registration and configuration events in chronological order

### Requirement: List registered computers
The system SHALL show registered computers with alias, private IP, sector, active status, and current presence state.

#### Scenario: Operator views destination list
- **WHEN** an operator opens the Mesa de Entrada sender view
- **THEN** the system SHALL display active computers as selectable destinations with their identifying details

### Requirement: Auto-identify destination by private IP
The system SHALL automatically match a destination computer to its registered record by private IP when the computer view or Windows notification app connects.

#### Scenario: Registered IP connects
- **WHEN** a destination computer connects from a private IP that matches an active registered computer
- **THEN** the system SHALL associate that browser session or notification app instance with the matching computer

#### Scenario: Unregistered IP connects
- **WHEN** a destination computer connects from a private IP that does not match an active registered computer
- **THEN** the system SHALL show that the computer is not configured and SHALL NOT receive messages until it is registered
