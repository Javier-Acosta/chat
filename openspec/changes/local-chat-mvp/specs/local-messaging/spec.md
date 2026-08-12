## ADDED Requirements

### Requirement: Send message to selected computer
The system SHALL allow Mesa de Entrada to send a text message to one selected active computer.

#### Scenario: Operator sends a valid message
- **WHEN** an operator selects an active computer, enters message text, and sends
- **THEN** the system SHALL create a message addressed to that computer and show it in the sender history

#### Scenario: Operator sends without text
- **WHEN** an operator attempts to send an empty message
- **THEN** the system SHALL reject the send action and keep the message draft editable

### Requirement: Reply from destination computer
The system SHALL allow a destination computer with an active browser session to reply to Mesa de Entrada within the same conversation.

#### Scenario: Destination sends a valid reply
- **WHEN** a destination user enters reply text in the computer conversation view and sends
- **THEN** the system SHALL create a reply message addressed to Mesa de Entrada and show it in the conversation history

#### Scenario: Destination sends empty reply
- **WHEN** a destination user attempts to send an empty reply
- **THEN** the system SHALL reject the send action and keep the reply draft editable

### Requirement: Receive messages in browser session
The system SHALL deliver messages to a destination computer while its receiver browser session is open and associated with that computer.

#### Scenario: Destination session is open
- **WHEN** a message is created for a computer with an active receiver session
- **THEN** the receiver view SHALL display the message without requiring a page refresh

#### Scenario: Destination session is closed
- **WHEN** a message is created for a computer with no active receiver session
- **THEN** the system SHALL keep the message in history and leave the computer marked offline

### Requirement: Preserve message history
The system SHALL store bidirectional message history with sender side, destination computer, message text, timestamps, and delivery state.

#### Scenario: Operator reviews previous messages
- **WHEN** an operator opens a computer's message history
- **THEN** the system SHALL show messages and replies for that computer in chronological order

### Requirement: Allow destination acknowledgement
The system SHALL require the recipient to acknowledge a received message with an explicit `Entendido` action before the message is considered read.

#### Scenario: Destination acknowledges message
- **WHEN** the destination user clicks `Entendido` on a message from Mesa de Entrada
- **THEN** the system SHALL update the message state so Mesa de Entrada can see that it was read

#### Scenario: Mesa de Entrada acknowledges reply
- **WHEN** Mesa de Entrada clicks `Entendido` on a reply from a destination computer
- **THEN** the system SHALL update the reply state so the destination computer can see that it was read
