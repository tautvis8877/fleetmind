# FleetMind Project Backup

This is a backup of the FleetMind project from the production server.

## Structure

- `api/` - Node.js/Express API server code
- `web/` - React/TypeScript web UI code
- `db/` - Database migrations and schema files
- `nginx/` - Nginx configuration files

## Deployment

The project is deployed using LXC containers:
- `fleetmind-api` - API server container
- `fleetmind-web` - Web UI container  
- `fleetmind-db` - PostgreSQL database container

## Server Information

- Host: Debian 12 VPS (Hostinger)
- IP: 72.61.22.153
- Domain: fleet-mind.com
- API: api.fleet-mind.com

