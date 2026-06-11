# IoT Dashboard - User Guide

This guide explains how to use all the features available in the IoT Dashboard application.

## Table of Contents

1. [Authentication](#authentication)
2. [Device Management](#device-management)
3. [Viewing Device Data](#viewing-device-data)
4. [Sensor Management](#sensor-management)
5. [Groups](#groups)
6. [Measurements](#measurements)
7. [Data Visualization](#data-visualization)
8. [Admin Features](#admin-features)

---

## Authentication

### Registering a New Account

1. Navigate to the **Login** page
2. Click on the **"Register"** link
3. Fill in the registration form with:
   - Email address
   - Password
   - Confirm password
4. Click **"Register"** to create your account
5. You will be redirected to the login page. Log in with your credentials.

### Logging In

1. Go to the **Login** page
2. Enter your email and password
3. Click **"Log In"**
4. You will be redirected to the **All Devices** page upon successful login

### Account Settings

- Click on your **profile icon** in the sidebar
- Navigate to **Account** to view/edit your profile information
- Go to **Change Password** to update your password securely
- Visit **Delete Account** if you wish to permanently delete your account

---

## Device Management

### Creating a New Device

1. From the **All Devices** page, click the **"Create Device"** button
2. Fill in the device details:
   - **Device Name**: A descriptive name for your device
   - **Protocol**: Select the communication protocol (MQTT, HTTP, etc.)
3. Click **"Create"**
4. Your new device will appear in the devices list
5. You'll receive a **device token** for authentication

### Viewing All Devices

1. Navigate to **All Devices** from the sidebar
2. Browse the list of all available devices
3. Use the **search bar** to find devices by:
   - Device ID
   - Device name
4. Filter devices by creator:
   - **All Devices**: Show all devices
   - **Developer Created**: Show devices created by administrators
   - **User Created**: Show devices created by regular users

### Device Details

1. Click **"View Details"** on any device to see:
   - Device name and ID
   - Protocol information
   - List of connected sensors
   - Historical data with multiple view options

2. Click **"View Live"** to see:
   - Real-time data from the device
   - Live sensor readings
   - Current sensor values

### Expanding Device Information

- Click the **chevron arrow** next to a device name to expand/collapse additional information
- View protocol type and sensor count
- See detailed sensor information
- View sensor types and units

### Favoriting Devices

- Click the **star icon** on any device to add it to favorites
- Favorited devices appear in the **Favorites** section
- Click the star again to remove from favorites

### Deleting a Device

1. Navigate to **All Devices** (Admin only feature)
2. Click the **"Delete"** button on the device you want to remove
3. Confirm the deletion
4. The device and all associated data will be permanently removed

---

## Viewing Device Data

### Device Details Page

The **Device Details** page provides comprehensive data visualization and querying capabilities.

#### Header Buttons

Located at the top of the page from left to right:

1. **Show/Hide Info**: Toggle device information panel (turns blue when visible)
2. **View/Hide Sensor Descriptions**: Display sensor descriptions in an organized panel (turns blue when visible)
3. **Custom Query**: Open advanced data filtering options (turns blue when panel is open)
4. **View Live**: Switch to real-time data view

#### Device Information Panel

Shows:
- Device name and ID
- Device description
- Communication protocol
- List of all connected sensors with their types

#### Sensor Descriptions Panel

- Lists all sensors with descriptions
- Automatically filters out sensors without descriptions
- Shows sensor name as title and description below
- Click **"View Sensor Descriptions"** to open the panel

#### Data Display Modes

**Table View:**
- Display data in a table format
- Shows timestamp and sensor value
- Latest data appears at the top
- Most recent readings first

**Graph View:**
- Visualize each sensor's data as a line chart
- Shows data trends over time
- Separate graph for each sensor
- Timestamps on X-axis, values on Y-axis

**Combined Graph:**
- Display all visible sensors on a single graph
- Compare multiple sensors simultaneously
- Toggle sensor visibility in the side panel
- Use the legend to identify sensor lines

#### Side Panel

Located on the left side of the Device Details page:

**Display Options:**
- **View Mode**: Select between Table, Graph, or Combined Graph views
- **Visible Sensors**: Checkbox list to show/hide individual sensors

---

## Custom Queries

The **Custom Query** panel allows you to filter device data by specific criteria.

### Using Custom Query

1. Click the **"Custom Query"** button at the top of the Device Details page
2. Configure your query:
   - **Sensor**: Select a specific sensor or "All sensors"
   - **Limit**: Set maximum number of data points (1-1000)
   - **Start Date/Time**: Specify when to start reading data
   - **End Date/Time**: Specify when to stop reading data

3. Click **"Apply Query"** to fetch the filtered data
4. A **"Custom query active"** badge appears when a custom query is in effect
5. Click **"Reset to Default"** to return to default data view

### Query Examples

- **Last 500 readings from specific sensor**: Select sensor, set limit to 500, leave dates empty
- **Data from specific date range**: Set start and end dates with times
- **All sensors for one hour**: Select "All sensors", set 1-hour time window

---

## Sensor Management

### Adding Sensor Descriptions (Admin Only)

1. Navigate to **Admin Panel** → **Manage Devices**
2. Click on a device to expand its details
3. Find the connected sensors section
4. Click the **"Edit"** button next to any sensor
5. In the modal that appears:
   - Sensor name is displayed (read-only)
   - Enter the description in the text area
6. Click **"Save"** to update
7. A success message confirms the update

### Viewing Sensor Descriptions

**On All Devices Page:**
1. Expand a device by clicking the chevron
2. Each sensor shows a collapsible dropdown
3. Click on a sensor to reveal its description
4. Sensors without descriptions cannot be expanded

**On Device Details Page:**
1. Click the **"View Sensor Descriptions"** button in the header
2. A panel displays all sensors with descriptions
3. Sensors without descriptions are automatically filtered out
4. View sensor name and description in an organized card layout

---

## Groups

### Creating a New Group

1. Navigate to **Groups** from the sidebar
2. Click **"Create Group"**
3. Enter the group:
   - **Group Name**: Give your group a meaningful name
   - **Description**: Optional description of the group's purpose
4. Click **"Create"**
5. Your new group will appear in the groups list

### Adding Devices to a Group

1. Navigate to **Groups**
2. Click on the group you want to modify
3. Click **"Add Device"**
4. Select device(s) from the available list
5. Click **"Add"** to confirm
6. Devices will now appear in the group

### Viewing Group Information

1. Click on a group in the **Groups** list
2. View all devices in the group
3. See group metadata (name, description, creation date)
4. Browse devices with their protocol and sensor information

### Managing Groups

- **Edit Group**: Click the edit button to change group name/description
- **Remove Devices**: Click the remove button next to any device
- **Delete Group**: Click the delete button to remove the entire group
- **Favorite Group**: Click the star icon to add to favorites

---

## Measurements

### Saving a Measurement

A **saved measurement** is a snapshot of device data from a specific time period that can be referenced later.

#### To Save a Measurement:

1. Navigate to **Device Details** page for any device
2. Click **"Custom Query"** to open the query panel
3. Configure your desired time range:
   - Set **Start Date/Time** and **End Date/Time**
   - Optionally select a specific sensor
   - Adjust the data limit if needed
4. Click **"Apply Query"** to fetch the data
5. Click the **"Save Measurement"** button in the Query Options panel
6. Fill in the modal:
   - **Measurement Name*** (required): Give your measurement a descriptive name
   - **Description**: Add optional context about the measurement
   - The query details (start/end times, sensor) are displayed for confirmation
7. Click **"Save"** to store the measurement
8. A success message confirms the saved measurement

### Viewing Saved Measurements

1. Navigate to **Measurements** from the sidebar
2. View all your saved measurements in a list
3. Click on any measurement to:
   - Load the saved query onto the Device Details page
   - View the exact data the measurement captured
   - Return to the original time period and sensor selection

### Measurement Details

Each saved measurement displays:
- **Name**: The measurement name you provided
- **Device**: Which device the measurement is from
- **Time Range**: Start and end timestamps
- **Sensor**: Specific sensor or "All sensors" if recorded from all sensors
- **Created Date**: When the measurement was saved

---

## Data Visualization

### Understanding the Views

#### Table View
- **Best for**: Viewing exact values and timestamps
- **Layout**: Rows represent individual data points
- **Order**: Newest data appears first
- **Features**: Shows sensor name, timestamp, and value
- **Unit Display**: Sensor unit (°C, V, %, etc.) shown in column header

#### Graph View
- **Best for**: Identifying trends and anomalies
- **Layout**: Line chart for each sensor separately
- **Time axis**: X-axis shows timestamps
- **Value axis**: Y-axis shows sensor readings
- **Hover**: Shows exact values and times when hovering over data points
- **Unit label**: Y-axis labeled with sensor unit

#### Combined Graph
- **Best for**: Comparing multiple sensors
- **Layout**: All selected sensors on one chart
- **Visibility toggle**: Use side panel to show/hide sensor lines
- **Legend**: Click legend items to toggle sensor visibility
- **Color coding**: Each sensor has a distinct color

### Units and Measurements

- Each sensor has an assigned **unit of measurement**
- Units are displayed in tables and graphs
- Examples: Celsius (°C), Voltage (V), Humidity (%), etc.
- Units can be managed by administrators in **Admin Panel** → **Manage Units**

---

## Admin Features

### Admin Dashboard Access

Admin-only features are accessible to users with Developer or Administrator roles.

### Device Management (Admin)

1. Navigate to **Admin Panel** → **Manage Devices**
2. View all devices across all users
3. Features:
   - Expand devices to see connected sensors
   - View sensor list and units
   - Edit sensor descriptions
   - Delete devices (if authorized)

### Managing Sensor Descriptions

1. In **Admin Device Management**, expand a device
2. Click **"Edit"** next to any sensor
3. Update the description and click **"Save"**
4. Changes are immediately reflected across the dashboard

### User Management (Admin)

1. Navigate to **Admin Panel** → **Users**
2. View all users in the system
3. Manage user roles and permissions
4. View user-created devices

### Unit Management (Admin)

1. Navigate to **Admin Panel** → **Manage Units**
2. View available measurement units
3. Add new units for custom sensors
4. Edit existing unit properties

---

## Tips & Best Practices

### Organizing Devices

- **Use descriptive names**: Makes devices easy to find in search
- **Add device descriptions**: Helps other users understand device purpose
- **Group related devices**: Create groups for devices monitoring the same thing
- **Add sensor descriptions**: Helps identify what each sensor measures

### Working with Data

- **Set realistic time ranges**: Large date ranges = slower queries
- **Use custom queries**: Narrow down data before saving measurements
- **Compare with graphs**: Use combined graph view to identify sensor relationships
- **Save important measurements**: Store significant data snapshots for reference

### Performance Tips

- **Limit data points**: Reduce the data limit when querying large time ranges
- **Use filters**: The filter panel helps narrow down visible data
- **Collapse unused panels**: Hide device info and descriptions when not needed

### Favorites & Organization

- **Star frequently used devices**: Quickly access your most-used devices
- **Name measurements clearly**: Descriptive names make measurements easier to find
- **Organize into groups**: Group related devices for better workflow

---

## Troubleshooting

### Device Not Showing Data

1. Check that the device is properly connected
2. Verify the device has sensors configured
3. Ensure data has been sent to the device within the query time range
4. Try resetting to default view and reloading

### Custom Query Returns No Results

- Verify the date range contains actual data
- Check that the selected sensor exists and has data
- Try expanding the date range
- Ensure the device is active and connected

### Sensor Descriptions Not Visible

- Verify you have admin permissions to edit descriptions
- Check that descriptions have been added (some sensors may not have descriptions)
- Use the "View Sensor Descriptions" button to filter out empty descriptions

---

## Keyboard Shortcuts

- **Esc**: Close modals and panels
- **Tab**: Navigate between form fields
- **Enter**: Submit forms and queries

---

## Support & More Information

For additional help or to report issues:
- Check the application logs in the browser console (Press F12)
- Contact your system administrator
- Refer to the backend API documentation

---

**Last Updated**: June 2, 2026

th