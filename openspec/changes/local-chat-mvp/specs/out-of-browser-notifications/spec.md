## ADDED Requirements

### Requirement: Notify without open browser
The system SHALL support notifying a destination computer of new messages even when the web browser is not open by using a lightweight Windows notification app installed or running on that destination computer.

#### Scenario: Message arrives while browser is closed
- **WHEN** Mesa de Entrada sends a message to a computer whose browser view is not open but whose Windows notification app is active
- **THEN** the destination computer SHALL show a local notification for the new message

#### Scenario: Notification app is unavailable
- **WHEN** Mesa de Entrada sends a message to a computer whose browser view and Windows notification app are both unavailable
- **THEN** the system SHALL keep the message in history and show the destination as unavailable for live notification

### Requirement: Auto-start Windows notification app
The system SHALL provide a lightweight Windows notification app that can start automatically with Windows on destination computers.

#### Scenario: Windows starts
- **WHEN** a destination computer starts Windows
- **THEN** the notification app SHALL start automatically according to its installed startup configuration

### Requirement: Associate notification app with configured computer
The system SHALL associate each Windows notification app instance with one active registered computer by private IP.

#### Scenario: Component starts for configured computer
- **WHEN** the Windows notification app starts on a destination computer with a matching registered private IP
- **THEN** it SHALL identify the registered computer it represents before receiving message notifications

#### Scenario: Component starts from unregistered IP
- **WHEN** the Windows notification app starts on a destination computer whose private IP is not registered
- **THEN** it SHALL report that the computer is not configured and SHALL NOT receive message notifications

#### Scenario: Computer configuration changes
- **WHEN** an operator changes the registered computer alias or private IP
- **THEN** the notification app SHALL use the latest configured identity on its next refresh or reconnect

### Requirement: Open conversation from notification
The system SHALL allow the destination user to open the computer conversation view from a local notification.

#### Scenario: User opens notification
- **WHEN** the destination user activates a local notification
- **THEN** the system SHALL open the computer conversation view for the notified computer
