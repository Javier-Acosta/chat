## ADDED Requirements

### Requirement: Private direct conversations
The system SHALL allow an authenticated active user to create or open a private direct conversation with one other active user.

#### Scenario: User starts a new direct conversation
- **WHEN** a user selects another active user with whom no direct conversation exists
- **THEN** the system creates one conversation whose only members are those two users

#### Scenario: User opens an existing direct conversation
- **WHEN** a user selects another active user with whom a direct conversation already exists
- **THEN** the system opens the existing conversation instead of creating a duplicate

### Requirement: Participant-only access
The system SHALL allow only a conversation member to list its messages, send a message to it, receive its updates, or mark its messages as read.

#### Scenario: Participant reads conversation history
- **WHEN** a conversation member opens the conversation
- **THEN** the system returns its messages in chronological order and no messages from other conversations

#### Scenario: Non-participant attempts access
- **WHEN** an authenticated user requests a conversation that they do not belong to
- **THEN** the system denies the request and does not reveal the conversation or its messages

### Requirement: Persistent direct messages
The system SHALL persist each accepted message with its conversation, sender, body, and creation time before confirming it to the sender.

#### Scenario: User sends a message
- **WHEN** a conversation member submits a non-empty valid message
- **THEN** the system stores it remotely and displays the confirmed message in that conversation

#### Scenario: Recipient opens later
- **WHEN** the other participant opens the conversation after the sender has gone offline
- **THEN** the system displays the persisted message

### Requirement: Administrator conversation-history clearing
The system SHALL allow Mesa de Entrada to clear the complete persisted history of a direct conversation. The system SHALL require explicit confirmation in the interface, deny this operation to non-administrators, and reset the conversation's read positions.

#### Scenario: Administrator clears a conversation
- **WHEN** Mesa de Entrada confirms Vaciar chat in an open conversation
- **THEN** the system deletes that conversation's messages for both participants, resets its visible history and read positions, and keeps the direct conversation available for future messages

#### Scenario: Employee cannot clear a conversation
- **WHEN** an employee attempts to call the conversation-history clearing operation
- **THEN** the system denies the request and preserves the message history

### Requirement: Remote conversation synchronization
The system SHALL synchronize new messages to a connected conversation participant over the Internet and SHALL reconcile the history after a temporary connection loss.

#### Scenario: Connected recipient receives a message
- **WHEN** one member sends a confirmed message while the other member has the conversation open and connected
- **THEN** the recipient's view displays the new message without a manual page refresh

#### Scenario: Recipient reconnects after a disconnect
- **WHEN** a conversation participant reconnects after messages were sent during the disconnection
- **THEN** the system retrieves and displays all missing authorized messages exactly once

### Requirement: Read state per participant
The system SHALL record a participant's last-read position for each direct conversation without exposing it to non-members.

#### Scenario: Recipient reads new messages
- **WHEN** a participant views messages newer than their recorded last-read position
- **THEN** the system updates that participant's read position for the conversation

#### Scenario: Sender sees a read receipt
- **WHEN** a recipient's read position includes a message sent by the other participant
- **THEN** the sender can see that the message has been read

#### Scenario: Background chat does not mark unseen messages as read
- **WHEN** a message arrives while the recipient's chat is hidden, unfocused, or scrolled away from that message
- **THEN** the system does not advance the read cursor beyond a received message actually displayed in the focused conversation

### Requirement: Employee arrival quick reply
The system SHALL offer employees a Ya voy quick reply in conversations with Mesa de Entrada, persisted and delivered as a normal private message without discarding a composed draft.

#### Scenario: Employee confirms they are coming
- **WHEN** an employee presses Ya voy after receiving a message from Mesa de Entrada
- **THEN** the chat saves and sends Ya voy. to Mesa de Entrada and prevents concurrent duplicate submissions while the send is pending

#### Scenario: Quick reply fails temporarily
- **WHEN** the quick reply cannot be saved
- **THEN** the chat shows a retryable error and preserves any composed draft
