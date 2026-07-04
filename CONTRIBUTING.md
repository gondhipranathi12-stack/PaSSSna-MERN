# Contributing to PaSSSna MERN

First off, thank you for considering contributing to PaSSSna MERN! It's people like you that make the open-source community such a great place to learn, inspire, and create.

## Where do I go from here?

If you've noticed a bug or have a feature request, please make sure to check the [Issues](../../issues) tab to see if it has already been reported. If not, feel free to open a new issue.

## Setting up your environment

1. Fork the repository and clone your fork locally.
2. Ensure you have Node.js (v20+) and MongoDB installed.
3. Copy the `.env.example` files to `.env` in both the `client/` and `server/` directories.
4. Run `npm install` in the root directory to install dependencies for both the frontend and backend.
5. Run `npm run dev` to start the development servers.

## Making a Pull Request

When you're ready to submit a pull request, please follow these guidelines:

1. **Create a branch** for your feature or bug fix (e.g., `feature/awesome-new-thing` or `fix/annoying-bug`).
2. **Commit your changes** with clear and descriptive commit messages.
3. **Run tests** and ensure everything is working correctly (`npm test --workspace server`).
4. **Push your branch** to your fork.
5. **Open a Pull Request** against the `main` branch of this repository. Provide a clear description of what you've done and why it's needed.

## Code Style

- We use standard ESLint and Prettier rules. Please ensure your code passes linting before submitting a PR.
- Follow the existing folder structure and naming conventions (`client/src/components`, `server/src/controllers`, etc.).
- Avoid committing sensitive information or `.env` files.

Thank you for your contributions!
