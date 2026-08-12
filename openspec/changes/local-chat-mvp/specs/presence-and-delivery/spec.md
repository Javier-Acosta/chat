## ADDED Requirements

### Requirement: Track active receiver sessions
The system SHALL track receiver browser sessions associated with registered computers.

#### Scenario: Receiver connects
- **WHEN** a destination computer opens the receiver view and selects or identifies its registered computer
- **THEN** the system SHALL mark that computer online while the session remains active

#### Scenario: Receiver disconnects
- **WHEN** a receiver session stops sending activity within the configured timeout
- **THEN** the system SHALL mark that computer offline unless another active session exists for the same computer

### Requirement: Show destination presence to Mesa de Entrada
The system SHALL show online/offline presence for each active destination computer before sending.

#### Scenario: Operator views online computer
- **WHEN** a registered computer has an active receiver session
- **THEN** the sender view SHALL show the computer as online

#### Scenario: Operator views offline computer
- **WHEN** a registered computer has no active receiver session
- **THEN** the sender view SHALL show the computer as offline

### Requirement: Update delivery state
The system SHALL maintain message delivery state as messages are created, delivered to an active session, and acknowledged by the recipient through `Entendido`.

#### Scenario: Message created
- **WHEN** Mesa de Entrada sends a message
- **THEN** the system SHALL mark the message as sent

#### Scenario: Message delivered to active receiver
- **WHEN** an active receiver session receives a message
- **THEN** the system SHALL mark the message as received

#### Scenario: Message acknowledged with Entendido
- **WHEN** the recipient clicks `Entendido` for the message
- **THEN** the system SHALL mark the message as read
