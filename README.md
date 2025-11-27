# Multi-Tenant SaaS Blogging Platform

A scalable, multi-tenant content management system engineered with the PERN stack and AWS cloud services. This application allows distinct organizations (tenants) to manage their own blog content with strict data isolation.

## 🚀 Tech Stack

* **Language:** TypeScript (Strict Mode)
* **Frontend:** React.js, Redux Toolkit (State Management), TailwindCSS
* **Backend:** Node.js, Express.js
* **Database & Storage:** AWS DynamoDB, Prisma ORM, AWS S3 (Image Storage)
* **Authentication:** BetterAuth (Secure Session Management)
* **Architecture:** Monolith with Modular Services (Designed for Serverless migration)

## ⚡ Key Features

* **Multi-Tenancy Architecture:** Implemented logical data isolation, allowing multiple organizations to coexist within a single database instance securely.
* **AWS S3 Integration:** High-performance image upload and retrieval system using pre-signed URLs for secure direct-to-bucket uploads.
* **Type-Safe Development:** Full TypeScript integration across Frontend and Backend to ensure code reliability and reduce runtime errors.
* **Secure Authentication:** Robust login and session handling using BetterAuth.

## 🛠️ Installation & Setup

1.  **Clone the repository**
    ```bash
    git clone [https://github.com/your-username/your-repo-name.git](https://github.com/your-username/your-repo-name.git)
    cd your-repo-name
    ```

2.  **Install Dependencies**
    ```bash
    npm install
    ```

3.  **Environment Setup**
    Create a `.env` file and add your credentials:
    ```env
    AWS_ACCESS_KEY_ID=your_key
    AWS_SECRET_ACCESS_KEY=your_secret
    AWS_REGION=your_region
    DATABASE_URL=your_prisma_connection_string
    BETTER_AUTH_SECRET=your_secret
    ```

4.  **Run the Server**
    ```bash
    npm run dev
    ```
