
import dotenv from 'dotenv';
import { pool } from './db.js';

dotenv.config();

// --------------------------------------------------
// DEVELOPMENT USER AND TEMPLATE INITIALIZATION
// --------------------------------------------------

export async function ensureDevelopmentRecords() {
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        // ------------------------------------------
        // 1. CREATE ROLES IF THEY DO NOT EXIST
        // ------------------------------------------

        await client.query(`
            INSERT INTO roles (role_name, description)
            VALUES
                ('doctor', 'Development doctor role'),
                ('reviewer', 'Development reviewer role'),
                ('administrator', 'Development administrator role')
            ON CONFLICT (role_name) DO NOTHING
        `);

        // ------------------------------------------
        // 2. CREATE TEMPORARY DEVELOPMENT USER
        // ------------------------------------------

        const userResult = await client.query(`
            INSERT INTO users (
                his_user_id,
                employee_id,
                full_name,
                email,
                department_id,
                is_active
            )
            VALUES (
                'ENDOCARE_LOCAL_DEV',
                'DEV-001',
                'ENDOCARE Development User',
                'endocare-dev@localhost',
                'GASTRO',
                TRUE
            )
            ON CONFLICT (his_user_id)
            DO UPDATE SET
                is_active = TRUE,
                updated_at = NOW()
            RETURNING id
        `);

        const developmentUserId = userResult.rows[0].id;

        // ------------------------------------------
        // 3. ASSIGN DOCTOR ROLE
        // ------------------------------------------

        const roleResult = await client.query(`
            SELECT id
            FROM roles
            WHERE role_name = 'doctor'
            LIMIT 1
        `);

        if (!roleResult.rows[0]) {
            throw new Error('Doctor role could not be initialized');
        }

        await client.query(
            `
            INSERT INTO user_roles (
                user_id,
                role_id
            )
            VALUES ($1, $2)
            ON CONFLICT (user_id, role_id) DO NOTHING
            `,
            [developmentUserId, roleResult.rows[0].id]
        );

        // ------------------------------------------
        // 4. CREATE UGI AND COLONOSCOPY TEMPLATES
        // ------------------------------------------

        const templates = [
            {
                code: 'ENDOCARE_UGI',
                name: 'Upper GI Endoscopy',
                procedure: 'Upper GI Endoscopy'
            },
            {
                code: 'ENDOCARE_COLONOSCOPY',
                name: 'Colonoscopy',
                procedure: 'Colonoscopy'
            }
        ];

        for (const template of templates) {
            const templateResult = await client.query(
                `
                INSERT INTO report_templates (
                    template_code,
                    template_name,
                    procedure_type,
                    description,
                    is_active,
                    created_by
                )
                VALUES ($1, $2, $3, $4, TRUE, $5)
                ON CONFLICT (template_code)
                DO UPDATE SET
                    is_active = TRUE,
                    updated_at = NOW()
                RETURNING id
                `,
                [
                    template.code,
                    template.name,
                    template.procedure,
                    'Development metadata for ENDOCARE reporting',
                    developmentUserId
                ]
            );

            const templateId = templateResult.rows[0].id;

            // --------------------------------------
            // 5. CREATE TEMPLATE VERSION 1
            // --------------------------------------

            await client.query(
                `
                INSERT INTO template_versions (
                    template_id,
                    version_number,
                    template_definition,
                    print_configuration,
                    approval_status,
                    created_by
                )
                VALUES (
                    $1,
                    1,
                    $2::jsonb,
                    '{}'::jsonb,
                    'approved',
                    $3
                )
                ON CONFLICT (template_id, version_number)
                DO NOTHING
                `,
                [
                    templateId,
                    JSON.stringify({
                        templateCode: template.code,
                        templateName: template.name,
                        procedureType: template.procedure,
                        source: 'development-metadata',
                        note: 'Actual report fields remain in the React application.'
                    }),
                    developmentUserId
                ]
            );
        }

        await client.query('COMMIT');

        console.log('----------------------------------------');
        console.log('ENDOCARE development records initialized');
        console.log('Development user:', developmentUserId);
        console.log('UGI template: Ready');
        console.log('Colonoscopy template: Ready');
        console.log('----------------------------------------');

        return developmentUserId;

    } catch (error) {
        await client.query('ROLLBACK');

        console.error(
            'Development initialization failed:',
            error.message
        );

        throw error;

    } finally {
        client.release();
    }
}
