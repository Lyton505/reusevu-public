# ReuseVU

This document provides instructions for setting up the ReuseVU backend application.

## Prerequisites

- Redis in docker
- MongoDB

## Environment Variables

### Required Configuration

- `BODY_LIMIT`: Maximum request body size in bytes. Default is 20MB (20971520 bytes) to handle listings with multiple images. Can be overridden in production using the environment variable.

### MongoDB Setup

- [ ] Import collection indices from the development database. Use getIndexes
- [ ] Ensure that the MongoDB instance is running and accessible.
