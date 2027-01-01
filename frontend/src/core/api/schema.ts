/**
 * FICHIER GÉNÉRÉ, NE PAS MODIFIER À LA MAIN.
 * Types de l'API tirés de frontend/openapi.json (python -m opencoach.commands.export_openapi,
 * puis npm run api:types). Utiliser via ApiResponse / ApiBody de ./types.
 */
/* eslint-disable */
export interface paths {
    "/api/absences": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Absences
         * @description Absences en cours et à venir.
         */
        get: operations["list_absences_api_absences_get"];
        put?: never;
        /** Create Absence */
        post: operations["create_absence_api_absences_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/absences/{absence_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Update Absence */
        put: operations["update_absence_api_absences__absence_id__put"];
        post?: never;
        /** Delete Absence */
        delete: operations["delete_absence_api_absences__absence_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/account/delete": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Delete My Account
         * @description Supprime définitivement le compte connecté et toutes ses données.
         */
        post: operations["delete_my_account_api_account_delete_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/account/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Export My Data
         * @description Prépare l'archive ZIP de toutes les données du compte (sans les secrets), en tâche de fond.
         *
         *     L'écran suit la tâche puis télécharge le fichier (``/api/jobs/{id}/file``).
         */
        post: operations["export_my_data_api_account_export_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/account/terms": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get My Terms
         * @description Version des conditions acceptée par le compte, face à la version en cours.
         */
        get: operations["get_my_terms_api_account_terms_get"];
        put?: never;
        /** Accept My Terms */
        post: operations["accept_my_terms_api_account_terms_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Activities
         * @description Sorties, sans doublon ; ``since`` limite à la période affichée.
         */
        get: operations["list_activities_api_activities_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/import-fit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Import Fit File
         * @description Importe une sortie depuis un fichier FIT, GPX ou TCX envoyé brut.
         *
         *     ``race_id`` : associe aussitôt la sortie à cette course.
         *     ``name``, ``sport``, ``archive`` : sortie lue dans une archive Strava
         *     (le navigateur ouvre le ZIP et envoie les sorties une par une).
         */
        post: operations["import_fit_file_api_activities_import_fit_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/previews": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Activity Previews
         * @description Vignettes de la liste : tracé GPS ou profil cardiaque, par identifiant de sortie.
         */
        get: operations["list_activity_previews_api_activities_previews_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/provider/{provider}/{provider_activity_id}/detail": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Activity Detail By Provider Id
         * @description Retourne le détail d'une activité via son identifiant fournisseur, sans dépendre d'une séance Coach.
         */
        get: operations["get_activity_detail_by_provider_id_api_activities_provider__provider___provider_activity_id__detail_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/{activity_id}/compare-candidates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Compare Candidates
         * @description Sorties à comparer avec celle-ci : au même endroit d'abord, puis les dernières du même sport.
         */
        get: operations["get_compare_candidates_api_activities__activity_id__compare_candidates_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/{activity_id}/compare/{other_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Activity Compare
         * @description Deux sorties côte à côte : chiffres, allure et cœur au fil de la distance, montées et descentes.
         */
        get: operations["get_activity_compare_api_activities__activity_id__compare__other_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/{activity_id}/detail": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Activity Detail
         * @description Retourne la fiche activité et le détail COROS conservé à l'import.
         */
        get: operations["get_activity_detail_api_activities__activity_id__detail_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/{activity_id}/detail/fetch": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Fetch Activity Detail
         * @description Récupère à la demande le détail COROS d'une sortie plus ancienne.
         */
        post: operations["fetch_activity_detail_api_activities__activity_id__detail_fetch_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/{activity_id}/detail/upload": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Upload Activity Detail
         * @description Complète une sortie avec le fichier FIT, GPX ou TCX exporté de la montre (envoyé brut).
         */
        post: operations["upload_activity_detail_api_activities__activity_id__detail_upload_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/{activity_id}/gpx": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Export Activity Gpx
         * @description Trace complète de la sortie : heure, altitude, FC, cadence, puissance.
         */
        get: operations["export_activity_gpx_api_activities__activity_id__gpx_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/{activity_id}/name": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Update Activity Name
         * @description Renomme une sortie ; la synchro ne remplacera plus ce nom.
         */
        put: operations["update_activity_name_api_activities__activity_id__name_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/{activity_id}/passages": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Activity Passages
         * @description Tes autres passages sur les montées, descentes et la boucle de cette sortie.
         */
        get: operations["get_activity_passages_api_activities__activity_id__passages_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/{activity_id}/records": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Activity Records
         * @description Records battus par cette sortie (de toujours ou de l'année).
         */
        get: operations["get_activity_records_api_activities__activity_id__records_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/{activity_id}/route": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Save Activity As Route
         * @description Range la trace de la sortie dans « Mes parcours » (une seule fois).
         */
        post: operations["save_activity_as_route_api_activities__activity_id__route_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/{activity_id}/shoe": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Update Activity Shoe
         * @description Change (ou retire) la chaussure d'une sortie et recalcule les compteurs.
         */
        put: operations["update_activity_shoe_api_activities__activity_id__shoe_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/{activity_id}/sport": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Update Activity Sport
         * @description Corrige le sport d'une sortie (ex. du ski de fond importé comme course).
         */
        put: operations["update_activity_sport_api_activities__activity_id__sport_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/{activity_id}/watch-laps": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Watch Laps
         * @description Tours enregistrés par la montre COROS, pour une sortie dont le détail manque.
         */
        get: operations["get_watch_laps_api_activities__activity_id__watch_laps_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/{activity_id}/weather": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Activity Weather
         * @description Météo pendant la sortie (point de départ GPS, sinon lieu du profil).
         */
        get: operations["get_activity_weather_api_activities__activity_id__weather_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/accounts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Accounts */
        get: operations["list_accounts_api_admin_accounts_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/accounts/{user_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Update Account
         * @description Modifie le nom, l'e-mail et l'identifiant de connexion d'un compte.
         */
        put: operations["update_account_api_admin_accounts__user_id__put"];
        post?: never;
        /**
         * Delete Account
         * @description Supprime définitivement le compte et toutes ses données.
         */
        delete: operations["delete_account_api_admin_accounts__user_id__delete"];
        options?: never;
        head?: never;
        /**
         * Update Account Status
         * @description Désactive (sessions révoquées) ou réactive un compte.
         */
        patch: operations["update_account_status_api_admin_accounts__user_id__patch"];
        trace?: never;
    };
    "/api/admin/accounts/{user_id}/admin": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Update Admin Right
         * @description Donne ou retire le droit administrateur à un autre compte.
         *
         *     Personne ne peut se le retirer à soi-même : il reste toujours au
         *     moins un administrateur.
         */
        put: operations["update_admin_right_api_admin_accounts__user_id__admin_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/accounts/{user_id}/pin": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Reset Pin
         * @description Nouveau PIN choisi par l'admin ; les sessions ouvertes sont révoquées.
         */
        post: operations["reset_pin_api_admin_accounts__user_id__pin_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/feedback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Feedback */
        get: operations["list_feedback_api_admin_feedback_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/feedback/{message_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete Feedback */
        delete: operations["delete_feedback_api_admin_feedback__message_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/feedback/{message_id}/read": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Mark Feedback Read */
        put: operations["mark_feedback_read_api_admin_feedback__message_id__read_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/feedback/{message_id}/reply": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reply Feedback */
        post: operations["reply_feedback_api_admin_feedback__message_id__reply_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Server Health */
        get: operations["get_server_health_api_admin_health_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/invitations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Invitations */
        get: operations["list_invitations_api_admin_invitations_get"];
        put?: never;
        /** Send Invitation */
        post: operations["send_invitation_api_admin_invitations_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/invitations/requests/{request_id}/decline": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Decline */
        post: operations["decline_api_admin_invitations_requests__request_id__decline_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/invitations/{invitation_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Revoke */
        delete: operations["revoke_api_admin_invitations__invitation_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/legal": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Admin Legal */
        get: operations["get_admin_legal_api_admin_legal_get"];
        /** Put Admin Legal */
        put: operations["put_admin_legal_api_admin_legal_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/mail": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Mail Settings */
        get: operations["get_mail_settings_api_admin_mail_get"];
        /** Put Mail Settings */
        put: operations["put_mail_settings_api_admin_mail_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/mail/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Test Mail Settings
         * @description Envoie un e-mail de test avec la configuration enregistrée.
         */
        post: operations["test_mail_settings_api_admin_mail_test_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/monitoring": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Monitoring */
        get: operations["get_monitoring_api_admin_monitoring_get"];
        /** Put Monitoring */
        put: operations["put_monitoring_api_admin_monitoring_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/monitoring/test/{kind}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Post Test */
        post: operations["post_test_api_admin_monitoring_test__kind__post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/overview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Admin Overview */
        get: operations["admin_overview_api_admin_overview_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/problems": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Problems */
        get: operations["list_problems_api_admin_problems_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/problems/resolve-all": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Resolve All Problems */
        post: operations["resolve_all_problems_api_admin_problems_resolve_all_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/problems/{problem_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Set Problem Resolution */
        put: operations["set_problem_resolution_api_admin_problems__problem_id__put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/tunnel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Tunnel */
        get: operations["get_tunnel_api_admin_tunnel_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/tunnel/restart": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Restart Tunnel */
        post: operations["restart_tunnel_api_admin_tunnel_restart_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/tunnel/stop": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Stop Tunnel */
        post: operations["stop_tunnel_api_admin_tunnel_stop_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/tunnel/token": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Put Tunnel Token
         * @description Essaie le jeton (30 s au plus) puis le garde s'il se connecte.
         */
        put: operations["put_tunnel_token_api_admin_tunnel_token_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/account": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Account
         * @description Retourne les informations du compte connecté.
         */
        get: operations["get_account_api_auth_account_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Update Account
         * @description Modifie les informations éditables du compte.
         */
        patch: operations["update_account_api_auth_account_patch"];
        trace?: never;
    };
    "/api/auth/change-pin": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Change Pin
         * @description Modifie le PIN de l'utilisateur authentifié.
         */
        post: operations["change_pin_api_auth_change_pin_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Login
         * @description Connexion normale par identifiant OpenCoach + PIN.
         */
        post: operations["login_api_auth_login_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Logout */
        post: operations["logout_api_auth_logout_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/logout-all": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Logout All
         * @description Déconnecte le compte de tous ses appareils.
         */
        post: operations["logout_all_api_auth_logout_all_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/register": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Register
         * @description Crée un compte.
         *
         *     Le premier compte de l'instance est créé librement et devient
         *     administrateur. Ensuite, seul un administrateur connecté peut
         *     créer de nouveaux comptes : l'inscription publique est fermée.
         */
        post: operations["register_api_auth_register_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/session": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Session */
        get: operations["session_api_auth_session_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/setup-status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Setup Status
         * @description Indique si OpenCoach attend encore son premier compte.
         */
        get: operations["setup_status_api_auth_setup_status_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/backups": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Backups */
        get: operations["list_backups_api_backups_get"];
        put?: never;
        /**
         * Create Backup
         * @description Crée une sauvegarde en tâche de fond ; l'écran suit la tâche.
         */
        post: operations["create_backup_api_backups_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/backups/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Backup Export
         * @description Destination externe (NAS) réglée et résultat de la dernière copie.
         */
        get: operations["get_backup_export_api_backups_export_get"];
        put?: never;
        /**
         * Run Backup Export
         * @description Copie tout de suite la dernière sauvegarde vers la destination externe.
         */
        post: operations["run_backup_export_api_backups_export_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/backups/export/encryption": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Put Backup Export Encryption
         * @description Copies du NAS chiffrées par une phrase secrète (gardée ailleurs par l'administrateur).
         */
        put: operations["put_backup_export_encryption_api_backups_export_encryption_put"];
        post?: never;
        /** Delete Backup Export Encryption */
        delete: operations["delete_backup_export_encryption_api_backups_export_encryption_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/backups/export/settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Put Backup Export Settings */
        put: operations["put_backup_export_settings_api_backups_export_settings_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/backups/export/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Test Backup Export
         * @description Essaie la destination sans l'enregistrer : écrit puis efface un petit fichier.
         */
        post: operations["test_backup_export_api_backups_export_test_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/backups/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Restore Uploaded Backup */
        post: operations["restore_uploaded_backup_api_backups_restore_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/backups/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Backup Status */
        get: operations["get_backup_status_api_backups_status_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/backups/{filename}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete Backup */
        delete: operations["delete_backup_api_backups__filename__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/backups/{filename}/download": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Download Backup */
        get: operations["download_backup_api_backups__filename__download_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/backups/{filename}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Restore Existing Backup */
        post: operations["restore_existing_backup_api_backups__filename__restore_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/budget": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Budget */
        get: operations["get_budget_api_budget_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/budget/entries": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Create Entry
         * @description Ajoute une dépense, et l'élément s'il est nouveau.
         */
        post: operations["create_entry_api_budget_entries_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/budget/entries/{entry_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Update Entry */
        put: operations["update_entry_api_budget_entries__entry_id__put"];
        post?: never;
        /**
         * Delete Entry
         * @description Retire la dépense ; l'élément (chaussure, gel…) reste en place.
         */
        delete: operations["delete_entry_api_budget_entries__entry_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/calendar/feed/{token}.ics": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Races Feed
         * @description Flux public (jeton secret dans l'adresse), lu par les agendas.
         */
        get: operations["races_feed_api_calendar_feed__token__ics_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/calendar/races-feed": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Races Feed
         * @description Chemin du lien d'abonnement, ou null s'il n'existe pas.
         */
        get: operations["get_races_feed_api_calendar_races_feed_get"];
        put?: never;
        /**
         * Regenerate Races Feed
         * @description Crée (ou remplace) le lien d'abonnement.
         */
        post: operations["regenerate_races_feed_api_calendar_races_feed_post"];
        /**
         * Revoke Races Feed
         * @description Supprime le lien : les agendas abonnés ne reçoivent plus rien.
         */
        delete: operations["revoke_races_feed_api_calendar_races_feed_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/climbs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Search Climbs */
        get: operations["search_climbs_api_climbs_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/climbs/route": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Climb Route */
        post: operations["climb_route_api_climbs_route_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/climbs/session/{session_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Session Target */
        get: operations["session_target_api_climbs_session__session_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/climbs/session/{session_id}/apply": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Apply Workout
         * @description Une seule action : échauffement allongé si besoin, séance renvoyée à la montre si elle l'a déjà,
         *     parcours enregistré et associé à la séance, puis envoyé dans COROS si la séance y est déjà
         *     (sinon il part avec elle la veille à 20 h). Chaque étape est rendue avec son état.
         */
        post: operations["apply_workout_api_climbs_session__session_id__apply_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/climbs/session/{session_id}/warmup": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Extend Warmup
         * @description Allonge l'échauffement pour arriver à la pente ; la montre et Intervals.icu suivent s'ils l'ont déjà.
         */
        post: operations["extend_warmup_api_climbs_session__session_id__warmup_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/climbs/workout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Climb Workout */
        post: operations["climb_workout_api_climbs_workout_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach-ai/chat": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Post Chat */
        post: operations["post_chat_api_coach_ai_chat_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach-ai/conversations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Conversations */
        get: operations["get_conversations_api_coach_ai_conversations_get"];
        put?: never;
        post?: never;
        /** Delete Conversations */
        delete: operations["delete_conversations_api_coach_ai_conversations_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach-ai/conversations/for-page": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Page Conversation
         * @description Discussion déjà ouverte depuis cette séance, sortie ou course : reprise à la réouverture.
         */
        get: operations["get_page_conversation_api_coach_ai_conversations_for_page_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach-ai/conversations/{conversation_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Conversation */
        get: operations["get_conversation_api_coach_ai_conversations__conversation_id__get"];
        put?: never;
        post?: never;
        /** Delete Conversation */
        delete: operations["delete_conversation_api_coach_ai_conversations__conversation_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach-ai/memories": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Memories */
        get: operations["get_memories_api_coach_ai_memories_get"];
        put?: never;
        /**
         * Post Memory
         * @description Enregistre une note validée par l'athlète (carte « Retenir » ou Réglages).
         */
        post: operations["post_memory_api_coach_ai_memories_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach-ai/memories/{memory_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Remove Memory */
        delete: operations["remove_memory_api_coach_ai_memories__memory_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach-ai/messages/{message_id}/proposals/{proposal_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Put Proposal State
         * @description Garde sur la carte le choix de l'athlète : appliquée ou refusée.
         */
        put: operations["put_proposal_state_api_coach_ai_messages__message_id__proposals__proposal_id__put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach-ai/settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Put Settings */
        put: operations["put_settings_api_coach_ai_settings_put"];
        post?: never;
        /** Delete Settings */
        delete: operations["delete_settings_api_coach_ai_settings_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach-ai/settings/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Test Settings */
        post: operations["test_settings_api_coach_ai_settings_test_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach-ai/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Status */
        get: operations["get_status_api_coach_ai_status_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach-ai/subscription/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Start Subscription Login
         * @description Lance ``claude setup-token`` sur le serveur et rend le lien de connexion à Claude.
         */
        post: operations["start_subscription_login_api_coach_ai_subscription_login_post"];
        /** Cancel Subscription Login */
        delete: operations["cancel_subscription_login_api_coach_ai_subscription_login_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach-ai/subscription/login/finish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Finish Subscription Login
         * @description Transmet le code de validation ; le jeton obtenu est enregistré chiffré, jamais renvoyé.
         */
        post: operations["finish_subscription_login_api_coach_ai_subscription_login_finish_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach-ai/tone": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Put Tone
         * @description Ton des réponses, changeable à tout moment sans toucher au compte.
         */
        put: operations["put_tone_api_coach_ai_tone_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/breathing": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Breathing */
        get: operations["get_breathing_api_coach_breathing_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/check-in": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Save Daily Checkin
         * @description Crée ou actualise le check-in du jour.
         */
        post: operations["save_daily_checkin_api_coach_check_in_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/check-in/history": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Daily Checkin History
         * @description Ressenti des derniers jours (du plus ancien à aujourd'hui), vide si non renseigné.
         */
        get: operations["get_daily_checkin_history_api_coach_check_in_history_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/check-in/today": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Today Daily Checkin
         * @description Retourne le dialogue quotidien du jour.
         */
        get: operations["get_today_daily_checkin_api_coach_check_in_today_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/check-in/today/sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Today Sessions
         * @description Séances du jour, ressenti noté ou non (à faire et déjà faites).
         */
        get: operations["get_today_sessions_api_coach_check_in_today_sessions_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/check-in/{checkin_id}/adaptation/decline": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Decline Daily Adaptation
         * @description Refuse l'adaptation et conserve la séance actuelle.
         */
        post: operations["decline_daily_adaptation_api_coach_check_in__checkin_id__adaptation_decline_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/drills": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Drills */
        get: operations["get_drills_api_coach_drills_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/exercises": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Exercises
         * @description Toutes les fiches, avec les libellés des filtres.
         */
        get: operations["get_exercises_api_coach_exercises_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/field-tests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Post Field Test */
        post: operations["post_field_test_api_coach_field_tests_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/gym": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Gym Sessions
         * @description Séances de musculation à la carte, au format du renforcement guidé.
         */
        get: operations["get_gym_sessions_api_coach_gym_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/hiit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Hiit Sessions
         * @description Séances HIIT à la carte : tours enchaînés, effort et récupération chronométrés.
         */
        get: operations["get_hiit_sessions_api_coach_hiit_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/library": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Session Library
         * @description Familles de séances et variantes dont dispose le coach.
         */
        get: operations["get_session_library_api_coach_library_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/library/preferences": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Session Preferences
         * @description Séances et exercices favoris (« favorite ») ou à éviter (« avoid »).
         */
        get: operations["get_session_preferences_api_coach_library_preferences_get"];
        /**
         * Put Session Preference
         * @description Met une séance en favori, à éviter, ou retire la préférence (null).
         */
        put: operations["put_session_preference_api_coach_library_preferences_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/mobility": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Mobility
         * @description Séances disponibles, propositions et séances faites de la semaine.
         */
        get: operations["get_mobility_api_coach_mobility_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/mobility/done": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Post Mobility Done */
        post: operations["post_mobility_done_api_coach_mobility_done_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/pending-sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Pending Sessions */
        get: operations["get_pending_sessions_api_coach_pending_sessions_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/programme": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Programme
         * @description Indique si l'athlète a un programme, sinon ce qui manque.
         */
        get: operations["get_programme_api_coach_programme_get"];
        put?: never;
        /**
         * Create Programme
         * @description Crée la semaine en cours, ou la suivante si elle est trop entamée.
         */
        post: operations["create_programme_api_coach_programme_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/proprioception": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Proprioception */
        get: operations["get_proprioception_api_coach_proprioception_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/return-to-training": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Return To Training
         * @description Arrêt en cours, reprise en cours ou reprise juste terminée.
         */
        get: operations["get_return_to_training_api_coach_return_to_training_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/return-to-training/declare": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Declare Stop
         * @description Déclare une blessure ou une maladie : le plan se met en pause.
         */
        post: operations["declare_stop_api_coach_return_to_training_declare_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/return-to-training/{constraint_id}/extend": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Extend Stop
         * @description Prolonge un arrêt encore en cours.
         */
        post: operations["extend_stop_api_coach_return_to_training__constraint_id__extend_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/return-to-training/{constraint_id}/final-check": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Record Final Check
         * @description Feu vert final : la reprise se termine si tout est confirmé.
         */
        post: operations["record_final_check_api_coach_return_to_training__constraint_id__final_check_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/return-to-training/{constraint_id}/recovered": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Mark Recovered
         * @description L'athlète se sent rétabli : la reprise commence aujourd'hui.
         */
        post: operations["mark_recovered_api_coach_return_to_training__constraint_id__recovered_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/return-to-training/{constraint_id}/step": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Record Step
         * @description Palier franchi sans douleur (ok) ou rechute.
         */
        post: operations["record_step_api_coach_return_to_training__constraint_id__step_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/strength/alternatives": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Post Alternatives */
        post: operations["post_alternatives_api_coach_strength_alternatives_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/strength/done": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Post Done
         * @description Séance à la carte terminée : gardée pour varier les prochaines, hors charge.
         */
        post: operations["post_done_api_coach_strength_done_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/strength/feeling": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Post Feeling
         * @description Ressenti de fin de séance guidée (renfo du Plan ou à la carte) : règle la prochaine séance créée.
         */
        post: operations["post_feeling_api_coach_strength_feeling_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/strength/generate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Post Generate */
        post: operations["post_generate_api_coach_strength_generate_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/strength/mine": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Mine */
        get: operations["get_mine_api_coach_strength_mine_get"];
        put?: never;
        /** Post Mine */
        post: operations["post_mine_api_coach_strength_mine_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/strength/mine/{saved_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Put Mine */
        put: operations["put_mine_api_coach_strength_mine__saved_id__put"];
        post?: never;
        /** Delete Mine */
        delete: operations["delete_mine_api_coach_strength_mine__saved_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/strength/optional": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Optional
         * @description Seconde séance de renfo proposée cette semaine, facultative.
         */
        get: operations["get_optional_api_coach_strength_optional_get"];
        put?: never;
        /**
         * Post Optional
         * @description Ajoute la séance proposée au Plan, en plus du programme (hors charge).
         */
        post: operations["post_optional_api_coach_strength_optional_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/strength/overview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Overview
         * @description Page Renfo : séances faites (programme, en plus, à la carte), renfo de la semaine et régularité.
         */
        get: operations["get_overview_api_coach_strength_overview_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/strength/schedule": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Post Schedule
         * @description Ajoute la séance au Plan, en plus du programme (hors charge prévue).
         */
        post: operations["post_schedule_api_coach_strength_schedule_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/test-suggestion": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Test Suggestion
         * @description Test de terrain conseillé (semaine allégée, 8 semaines après le dernier), ou rien.
         *
         *     Une proposition seulement : l'athlète le programme lui-même, ou non.
         */
        get: operations["get_test_suggestion_api_coach_test_suggestion_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/today": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Today Coach Decision */
        get: operations["get_today_coach_decision_api_coach_today_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/training-block": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Training Block
         * @description Ce qui limite l'athlète pour sa prochaine course, et ce qu'a donné le dernier bloc.
         */
        get: operations["get_training_block_api_coach_training_block_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/trajectory": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Coach Trajectory
         * @description Retourne la progression continue jusqu'à la course principale.
         */
        get: operations["get_coach_trajectory_api_coach_trajectory_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/weekly-plan": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Weekly Plan
         * @description Retourne le plan persistant de la semaine demandée.
         */
        get: operations["get_weekly_plan_api_coach_weekly_plan_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/weekly-review": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Weekly Review
         * @description Ce que la semaine a apporté, et la suite ; rien avant le premier bilan.
         */
        get: operations["get_weekly_review_api_coach_weekly_review_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/weeks/{week_start}/outlook": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Week Outlook */
        get: operations["get_week_outlook_api_coach_weeks__week_start__outlook_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/weeks/{week_start}/progress": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Week Progress
         * @description Mêmes règles que le bilan du dimanche.
         */
        get: operations["get_week_progress_api_coach_weeks__week_start__progress_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/coach/weeks/{week_start}/volume": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Weekly Volume
         * @description Volume prévu de la semaine comparé au volume déclaré.
         */
        get: operations["get_weekly_volume_api_coach_weeks__week_start__volume_get"];
        put?: never;
        /**
         * Decide Weekly Volume
         * @description Refait la semaine selon le temps disponible, ou en entier.
         */
        post: operations["decide_weekly_volume_api_coach_weeks__week_start__volume_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/documents": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Documents */
        get: operations["get_documents_api_documents_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/documents/{kind}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Put Document */
        put: operations["put_document_api_documents__kind__put"];
        post?: never;
        /** Delete Document */
        delete: operations["delete_document_api_documents__kind__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/documents/{kind}/files/{side}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Document File */
        get: operations["get_document_file_api_documents__kind__files__side__get"];
        /** Put Document File */
        put: operations["put_document_file_api_documents__kind__files__side__put"];
        post?: never;
        /** Delete Document File */
        delete: operations["delete_document_file_api_documents__kind__files__side__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/equipment/barcode/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Lookup Equipment Barcode */
        get: operations["lookup_equipment_barcode_api_equipment_barcode__code__get"];
        /**
         * Remember Equipment Barcode
         * @description Garde les champs relus par l'athlète : le prochain scan du même code les reprend.
         */
        put: operations["remember_equipment_barcode_api_equipment_barcode__code__put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/equipment/gear": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Gear */
        get: operations["list_gear_api_equipment_gear_get"];
        put?: never;
        /** Create Gear */
        post: operations["create_gear_api_equipment_gear_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/equipment/gear/categories": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Gear Categories */
        get: operations["get_gear_categories_api_equipment_gear_categories_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/equipment/gear/{gear_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Update Gear */
        put: operations["update_gear_api_equipment_gear__gear_id__put"];
        post?: never;
        /** Delete Gear */
        delete: operations["delete_gear_api_equipment_gear__gear_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/equipment/proofs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Purchase Proofs
         * @description Preuves d'achat, la plus récente d'abord ; celles d'un objet avec ``kind`` et ``ref_id``.
         */
        get: operations["list_purchase_proofs_api_equipment_proofs_get"];
        put?: never;
        /** Add Purchase Proof */
        post: operations["add_purchase_proof_api_equipment_proofs_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/equipment/proofs/{proof_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete Purchase Proof */
        delete: operations["delete_purchase_proof_api_equipment_proofs__proof_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/equipment/proofs/{proof_id}/file": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Purchase Proof File */
        get: operations["get_purchase_proof_file_api_equipment_proofs__proof_id__file_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/equipment/sizes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Sizes */
        get: operations["get_sizes_api_equipment_sizes_get"];
        /** Put Sizes */
        put: operations["put_sizes_api_equipment_sizes_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/equipment/watches/{watch_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Watch Details
         * @description Fiche d'une montre : ses sorties dans OpenCoach, et ce que COROS en dit.
         */
        get: operations["get_watch_details_api_equipment_watches__watch_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/feedback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List My Feedback */
        get: operations["list_my_feedback_api_feedback_get"];
        put?: never;
        /** Send Feedback */
        post: operations["send_feedback_api_feedback_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Health
         * @description Confirme que le processus FastAPI répond, avec la version qui tourne
         *     (contrôlée après chaque mise en production).
         */
        get: operations["health_api_health_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/health/ready": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Readiness
         * @description Vérifie que l'application peut accéder à sa base.
         */
        get: operations["readiness_api_health_ready_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/integrations/coros/connection": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Coros Connection */
        get: operations["get_coros_connection_api_integrations_coros_connection_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/integrations/coros/fitness-status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Coros Fitness Status
         * @description Récupération du moment et forme COROS (VO2max, seuil, prédictions).
         */
        get: operations["get_coros_fitness_status_api_integrations_coros_fitness_status_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/integrations/coros/oauth/poll": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Poll Coros Oauth */
        post: operations["poll_coros_oauth_api_integrations_coros_oauth_poll_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/integrations/coros/oauth/start": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Start Coros Oauth */
        post: operations["start_coros_oauth_api_integrations_coros_oauth_start_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/integrations/coros/settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Update Coros Settings */
        put: operations["update_coros_settings_api_integrations_coros_settings_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/integrations/coros/sync": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Sync Coros History
         * @description Import synchrone compatible, exécuté par le worker COROS partagé.
         */
        post: operations["sync_coros_history_api_integrations_coros_sync_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/integrations/coros/sync/start": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Start Coros Sync */
        post: operations["start_coros_sync_api_integrations_coros_sync_start_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/integrations/coros/sync/status/{job_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Coros Sync Status */
        get: operations["get_coros_sync_status_api_integrations_coros_sync_status__job_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/integrations/coros/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Test Coros Connection
         * @description Vérifie le renouvellement OAuth et l'accès au serveur MCP.
         */
        post: operations["test_coros_connection_api_integrations_coros_test_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/integrations/coros/workouts/{session_id}/push": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Push Training Session To Coros
         * @description Crée ou actualise la séance OpenCoach planifiée dans le calendrier COROS.
         */
        post: operations["push_training_session_to_coros_api_integrations_coros_workouts__session_id__push_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/integrations/intervals/connection": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Intervals Connection
         * @description Retourne l'état de configuration Intervals.icu.
         */
        get: operations["get_intervals_connection_api_integrations_intervals_connection_get"];
        /**
         * Save Intervals Connection
         * @description Crée ou met à jour la connexion Intervals.icu.
         */
        put: operations["save_intervals_connection_api_integrations_intervals_connection_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/integrations/intervals/connection/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Test Intervals Connection
         * @description Teste des credentials Intervals.icu sans les enregistrer.
         */
        post: operations["test_intervals_connection_api_integrations_intervals_connection_test_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/integrations/intervals/connection/test-saved": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Test Saved Intervals Connection
         * @description Teste la connexion Intervals.icu enregistrée.
         */
        post: operations["test_saved_intervals_connection_api_integrations_intervals_connection_test_saved_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/integrations/intervals/sync": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Sync Intervals
         * @description Synchronise activités et Wellness Intervals.icu.
         */
        post: operations["sync_intervals_api_integrations_intervals_sync_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/integrations/intervals/sync/initial/start": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Start Initial Intervals Sync
         * @description Démarre le bootstrap Intervals.icu en arrière-plan.
         */
        post: operations["start_initial_intervals_sync_api_integrations_intervals_sync_initial_start_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/integrations/intervals/sync/initial/status/{job_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Initial Intervals Sync Status
         * @description Retourne l'état du bootstrap Intervals.icu.
         */
        get: operations["get_initial_intervals_sync_status_api_integrations_intervals_sync_initial_status__job_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/invitations/request": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Ask Invitation */
        post: operations["ask_invitation_api_invitations_request_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/invitations/{token}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Preview Invitation */
        get: operations["preview_invitation_api_invitations__token__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/jobs/{job_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Job */
        get: operations["get_job_api_jobs__job_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/jobs/{job_id}/file": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Download Job File */
        get: operations["download_job_file_api_jobs__job_id__file_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/legal": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Legal
         * @description Public : nom et contact du responsable, version des textes.
         */
        get: operations["get_legal_api_legal_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/map-preferences": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Map Preferences */
        get: operations["get_map_preferences_api_map_preferences_get"];
        /** Put Map Preferences */
        put: operations["put_map_preferences_api_map_preferences_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/maps/heatmap": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Heatmap */
        get: operations["get_heatmap_api_maps_heatmap_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/maps/home": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Home */
        get: operations["get_home_api_maps_home_get"];
        /** Put Home */
        put: operations["put_home_api_maps_home_put"];
        post?: never;
        /** Delete Home */
        delete: operations["delete_home_api_maps_home_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/notifications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Notifications */
        get: operations["list_notifications_api_notifications_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/notifications/all": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete All Notifications */
        delete: operations["delete_all_notifications_api_notifications_all_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/notifications/preferences": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Notification Preferences
         * @description Types de notifications et leur état (activé ou coupé).
         */
        get: operations["get_notification_preferences_api_notifications_preferences_get"];
        /**
         * Put Notification Preferences
         * @description Active ou coupe des types de notifications ({"monthly_summary": false}).
         */
        put: operations["put_notification_preferences_api_notifications_preferences_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/notifications/read-all": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Mark All Read */
        post: operations["mark_all_read_api_notifications_read_all_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/notifications/{notification_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete Notification */
        delete: operations["delete_notification_api_notifications__notification_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/notifications/{notification_id}/read": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Mark Notification Read */
        post: operations["mark_notification_read_api_notifications__notification_id__read_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/nutrition/barcode/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lookup Barcode
         * @description Produit déjà enregistré avec ce code, sinon une fiche à compléter.
         */
        get: operations["lookup_barcode_api_nutrition_barcode__code__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/nutrition/consumption": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Consumption */
        get: operations["get_consumption_api_nutrition_consumption_get"];
        /**
         * Save Consumption
         * @description Liste complète de ce qui a été pris ; le stock suit.
         */
        put: operations["save_consumption_api_nutrition_consumption_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/nutrition/products": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Products */
        get: operations["list_products_api_nutrition_products_get"];
        put?: never;
        /** Create Product */
        post: operations["create_product_api_nutrition_products_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/nutrition/products/{product_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Update Product */
        put: operations["update_product_api_nutrition_products__product_id__put"];
        post?: never;
        /** Delete Product */
        delete: operations["delete_product_api_nutrition_products__product_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/nutrition/products/{product_id}/merge": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Merge Duplicate
         * @description Réunit deux fiches du même produit ; tous les achats sont gardés.
         */
        post: operations["merge_duplicate_api_nutrition_products__product_id__merge_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/nutrition/products/{product_id}/stock": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Correct Stock
         * @description « Il m'en reste N », sans toucher aux dépenses.
         */
        post: operations["correct_stock_api_nutrition_products__product_id__stock_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/problems/browser": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Report Browser Problem */
        post: operations["report_browser_problem_api_problems_browser_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/profile": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Profile */
        get: operations["get_profile_api_profile_get"];
        /** Update Profile */
        put: operations["update_profile_api_profile_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/profile/estimates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Profile Estimates
         * @description Repères estimés du premier réglage (FC max, seuils, zones, VMA), rien d'enregistré.
         */
        get: operations["get_profile_estimates_api_profile_estimates_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/profile/goal": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Goal */
        get: operations["read_goal_api_profile_goal_get"];
        /** Update Goal */
        put: operations["update_goal_api_profile_goal_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/profile/goal/chrono-vma": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Apply Chrono
         * @description VMA du profil mise à celle du chrono : toujours au toucher de l'athlète.
         */
        post: operations["apply_chrono_api_profile_goal_chrono_vma_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/profile/level-suggestion": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Level Suggestion
         * @description Niveau ou tolérance à la fatigue qui suit l'athlète, à valider par lui.
         */
        get: operations["get_level_suggestion_api_profile_level_suggestion_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/profile/level-suggestion/apply": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Post Level Suggestion */
        post: operations["post_level_suggestion_api_profile_level_suggestion_apply_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/profile/pace-suggestion": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Pace Suggestion
         * @description VMA qui suit l'allure au seuil de la montre, à valider par l'athlète.
         */
        get: operations["get_pace_suggestion_api_profile_pace_suggestion_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/profile/pace-suggestion/apply": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Post Pace Suggestion */
        post: operations["post_pace_suggestion_api_profile_pace_suggestion_apply_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/profile/pps": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Pps */
        get: operations["get_pps_api_profile_pps_get"];
        /** Put Pps */
        put: operations["put_pps_api_profile_pps_put"];
        post?: never;
        /** Delete Pps */
        delete: operations["delete_pps_api_profile_pps_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/profile/pps/certificate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Certificate */
        get: operations["get_certificate_api_profile_pps_certificate_get"];
        /**
         * Put Certificate
         * @description Certificat envoyé brut (PDF, PNG, JPEG ou WebP, 8 Mo au plus).
         */
        put: operations["put_certificate_api_profile_pps_certificate_put"];
        post?: never;
        /** Delete Certificate */
        delete: operations["delete_certificate_api_profile_pps_certificate_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/profile/strength-equipment": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Strength Equipment */
        get: operations["get_strength_equipment_api_profile_strength_equipment_get"];
        /** Put Strength Equipment */
        put: operations["put_strength_equipment_api_profile_strength_equipment_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/profile/threshold-suggestion": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Threshold Suggestion
         * @description Seuil lactique mesuré par la montre, à valider par l'athlète.
         */
        get: operations["get_threshold_suggestion_api_profile_threshold_suggestion_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/push/devices": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** List Push Devices */
        post: operations["list_push_devices_api_push_devices_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/push/devices/{device_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete Push Device */
        delete: operations["delete_push_device_api_push_devices__device_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/push/preferences": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Update Push Preferences */
        post: operations["update_push_preferences_api_push_preferences_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/push/preferences/read": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Get Push Preferences */
        post: operations["get_push_preferences_api_push_preferences_read_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/push/public-key": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Public Key */
        get: operations["get_public_key_api_push_public_key_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/push/subscriptions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Subscribe */
        post: operations["subscribe_api_push_subscriptions_post"];
        /** Unsubscribe */
        delete: operations["unsubscribe_api_push_subscriptions_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/push/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Send Test Notification
         * @description Envoie une notification de test sur tous les appareils du compte.
         */
        post: operations["send_test_notification_api_push_test_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/races": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Races
         * @description Retourne les courses de l'athlète.
         */
        get: operations["list_races_api_races_get"];
        put?: never;
        /**
         * Create Race
         * @description Crée une nouvelle course.
         */
        post: operations["create_race_api_races_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/races/{race_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Race
         * @description Retourne une course par identifiant.
         */
        get: operations["get_race_api_races__race_id__get"];
        /**
         * Update Race
         * @description Met à jour une course complète.
         */
        put: operations["update_race_api_races__race_id__put"];
        post?: never;
        /**
         * Delete Race
         * @description Supprime une course et recalcule le planning si nécessaire.
         */
        delete: operations["delete_race_api_races__race_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/races/{race_id}/acclimatization": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Race Acclimatization
         * @description Chaleur prévue (ou habituelle), altitude du parcours et horaire de départ : comment s'y préparer.
         */
        get: operations["get_race_acclimatization_api_races__race_id__acclimatization_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/races/{race_id}/candidate-activities": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Race Candidate Activities
         * @description Retourne les activités réalisées le jour de la course.
         */
        get: operations["list_race_candidate_activities_api_races__race_id__candidate_activities_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/races/{race_id}/course": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Course
         * @description Parcours GPX de la course, découpé avec les temps de passage.
         */
        get: operations["get_course_api_races__race_id__course_get"];
        /**
         * Upload Course
         * @description Importe (ou remplace) le fichier GPX du parcours, envoyé brut.
         */
        put: operations["upload_course_api_races__race_id__course_put"];
        post?: never;
        /**
         * Remove Course
         * @description Supprime le parcours importé.
         */
        delete: operations["remove_course_api_races__race_id__course_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/races/{race_id}/course/coros": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Send Course To Coros
         * @description Range le parcours de la course dans « Parcours » de l'application COROS.
         */
        post: operations["send_course_to_coros_api_races__race_id__course_coros_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/races/{race_id}/course/gpx": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Download Course Gpx
         * @description Le parcours de la course en GPX, pour l'ouvrir dans l'éditeur et y poser des repères.
         */
        get: operations["download_course_gpx_api_races__race_id__course_gpx_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/races/{race_id}/debrief": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Race Debrief
         * @description Bilan d'une course, gardé en base une fois établi.
         *
         *     Refait seulement si le résultat, la sortie ou le parcours change ; la
         *     prochaine course, elle, est toujours relue.
         */
        get: operations["get_race_debrief_api_races__race_id__debrief_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/races/{race_id}/gear": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Race Gear
         * @description Matériel conseillé pour la course, coché quand l'athlète le possède.
         */
        get: operations["get_race_gear_api_races__race_id__gear_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/races/{race_id}/meals": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Race Meals
         * @description Repas simples de l'avant-veille au départ, à l'heure de la course.
         */
        get: operations["get_race_meals_api_races__race_id__meals_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/races/{race_id}/plan": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Race Plan
         * @description Plan de course personnalisé d'une course prévue.
         */
        get: operations["get_race_plan_api_races__race_id__plan_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/races/{race_id}/previous-edition": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Previous Edition
         * @description Édition précédente (temps, classement) et comparaison avec celle-ci.
         */
        get: operations["get_previous_edition_api_races__race_id__previous_edition_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/races/{race_id}/sleep": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Race Sleep
         * @description Sommeil des trois dernières nuits avant la course, conseillé puis mesuré.
         */
        get: operations["get_race_sleep_api_races__race_id__sleep_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/races/{race_id}/weather": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Race Weather
         * @description Prévisions du jour J et consignes (hydratation, tenue).
         */
        get: operations["get_race_weather_api_races__race_id__weather_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/readiness/today": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Today Readiness */
        get: operations["get_today_readiness_api_readiness_today_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/reminders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Reminders */
        get: operations["list_reminders_api_reminders_get"];
        put?: never;
        /** Create Reminder */
        post: operations["create_reminder_api_reminders_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/reminders/unread": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Unread Reminders
         * @description Nombre de rappels partis et pas encore vus : pastille de « Rappels » dans le menu.
         */
        get: operations["unread_reminders_api_reminders_unread_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/reminders/{reminder_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Update Reminder */
        put: operations["update_reminder_api_reminders__reminder_id__put"];
        post?: never;
        /** Delete Reminder */
        delete: operations["delete_reminder_api_reminders__reminder_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/routes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Routes */
        get: operations["list_routes_api_routes_get"];
        put?: never;
        /** Create Route */
        post: operations["create_route_api_routes_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/routes/import": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Import Gpx
         * @description Lit un GPX et le rend modifiable ; rien n'est enregistré.
         */
        post: operations["import_gpx_api_routes_import_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/routes/leg": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Leg
         * @description Trace entre deux points, par les chemins, la route ou en ligne droite.
         */
        get: operations["get_leg_api_routes_leg_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/routes/places": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Places
         * @description Adresses et lieux, les plus proches de la ville de l'athlète d'abord.
         */
        get: operations["get_places_api_routes_places_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/routes/session-targets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Session Targets
         * @description Distance et D+ à viser pour les séances de course à venir.
         */
        get: operations["get_session_targets_api_routes_session_targets_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/routes/suggestions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Create Suggestions
         * @description Lance la recherche de boucles ; l'écran suit son avancement.
         */
        post: operations["create_suggestions_api_routes_suggestions_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/routes/suggestions/{job_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Suggestions */
        get: operations["get_suggestions_api_routes_suggestions__job_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/routes/{route_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Route */
        get: operations["get_route_api_routes__route_id__get"];
        /** Update Route */
        put: operations["update_route_api_routes__route_id__put"];
        post?: never;
        /** Delete Route */
        delete: operations["delete_route_api_routes__route_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/routes/{route_id}/coros": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Send Route To Watch
         * @description Range le parcours dans « Parcours » de l'application COROS.
         */
        post: operations["send_route_to_watch_api_routes__route_id__coros_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/routes/{route_id}/gpx": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Export Gpx */
        get: operations["export_gpx_api_routes__route_id__gpx_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/routes/{route_id}/share": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Share */
        get: operations["get_share_api_routes__route_id__share_get"];
        /**
         * Put Share
         * @description Reçoit la carte dessinée (PNG) et rend le chemin du lien public.
         */
        put: operations["put_share_api_routes__route_id__share_put"];
        post?: never;
        /**
         * Remove Share
         * @description Le lien cesse de fonctionner.
         */
        delete: operations["remove_share_api_routes__route_id__share_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Search */
        get: operations["search_api_search_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/season-review": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Season Review
         * @description Chiffres, régularité, temps forts, courses et conseils d'une année.
         */
        get: operations["get_season_review_api_season_review_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/season-review/email": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Email Season Review
         * @description Envoie le souvenir de l'année à l'adresse du compte, en tâche de fond (images et e-mail prennent du temps).
         */
        post: operations["email_season_review_api_season_review_email_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/season-review/month": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Month Report
         * @description Bilan complet d'un mois : chiffres, programme, nuits, forme et conseils du coach.
         */
        get: operations["get_month_report_api_season_review_month_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/share/routes/{token}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Shared Page
         * @description Page publique (jeton secret dans l'adresse) : carte, chiffres, GPX.
         */
        get: operations["shared_page_api_share_routes__token__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/share/routes/{token}/card.png": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Shared Image */
        get: operations["shared_image_api_share_routes__token__card_png_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/share/routes/{token}/gpx": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Shared Gpx */
        get: operations["shared_gpx_api_share_routes__token__gpx_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/system/tasks": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Automated Tasks
         * @description Retourne les timers systemd appartenant à OpenCoach.
         *
         *     Cette route est strictement en lecture seule.
         *     Seules les unités `opencoach-*.timer` sont exposées.
         */
        get: operations["get_automated_tasks_api_system_tasks_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Training Sessions
         * @description Retourne les séances comprises dans une période.
         */
        get: operations["list_training_sessions_api_training_sessions_get"];
        put?: never;
        /**
         * Create Training Session
         * @description Crée une séance d'entraînement supplémentaire.
         */
        post: operations["create_training_session_api_training_sessions_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/available-activities": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Available Activities
         * @description Retourne les activités non liées disponibles pour une date.
         */
        get: operations["list_available_activities_api_training_sessions_available_activities_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Training Session
         * @description Retourne une séance par identifiant.
         */
        get: operations["get_training_session_api_training_sessions__session_id__get"];
        put?: never;
        post?: never;
        /** Delete Training Session */
        delete: operations["delete_training_session_api_training_sessions__session_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}/activity": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Update Training Session Activity
         * @description Associe ou désassocie une activité à une séance.
         */
        patch: operations["update_training_session_activity_api_training_sessions__session_id__activity_patch"];
        trace?: never;
    };
    "/api/training-sessions/{session_id}/candidate-activities": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Candidate Activities
         * @description Retourne les activités réalisées le jour de la séance.
         */
        get: operations["list_candidate_activities_api_training_sessions__session_id__candidate_activities_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}/change": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Change Session
         * @description Applique le choix ; les jours possibles sont recalculés avant d'écrire.
         */
        post: operations["change_session_api_training_sessions__session_id__change_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}/change-options": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Change Options
         * @description Jours possibles : selon la forme du jour, ou pour organiser la semaine.
         */
        get: operations["get_change_options_api_training_sessions__session_id__change_options_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}/debrief": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Training Session Debrief
         * @description Retourne le débriefing d'une séance validée.
         */
        get: operations["get_training_session_debrief_api_training_sessions__session_id__debrief_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}/equipment-proposal": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Training Session Equipment Proposal
         * @description Propose la chaussure OpenCoach pour une activité.
         */
        get: operations["get_training_session_equipment_proposal_api_training_sessions__session_id__equipment_proposal_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}/field-test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Field Test */
        get: operations["get_field_test_api_training_sessions__session_id__field_test_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}/field-test/apply": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Post Field Test Apply */
        post: operations["post_field_test_apply_api_training_sessions__session_id__field_test_apply_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}/gear": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Session Gear */
        get: operations["get_session_gear_api_training_sessions__session_id__gear_get"];
        /** Put Session Gear */
        put: operations["put_session_gear_api_training_sessions__session_id__gear_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}/guidance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Training Session Guidance
         * @description Retourne la fiche explicative complète d'une séance.
         */
        get: operations["get_training_session_guidance_api_training_sessions__session_id__guidance_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}/intervals": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Send Session To Intervals */
        post: operations["send_session_to_intervals_api_training_sessions__session_id__intervals_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}/reopen": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reopen Training Session */
        post: operations["reopen_training_session_api_training_sessions__session_id__reopen_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}/route": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Session Route */
        get: operations["get_session_route_api_training_sessions__session_id__route_get"];
        /** Put Session Route */
        put: operations["put_session_route_api_training_sessions__session_id__route_put"];
        post?: never;
        /** Delete Session Route */
        delete: operations["delete_session_route_api_training_sessions__session_id__route_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}/shoe": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Session Shoe */
        get: operations["get_session_shoe_api_training_sessions__session_id__shoe_get"];
        /** Put Session Shoe */
        put: operations["put_session_shoe_api_training_sessions__session_id__shoe_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Update Training Session Status
         * @description Modifie le statut d'une séance.
         */
        patch: operations["update_training_session_status_api_training_sessions__session_id__status_patch"];
        trace?: never;
    };
    "/api/training-sessions/{session_id}/steps": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Session Steps */
        get: operations["session_steps_api_training_sessions__session_id__steps_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}/swap": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Swap Session
         * @description Remplace la séance par l'option choisie (conservée si la semaine est régénérée).
         */
        post: operations["swap_session_api_training_sessions__session_id__swap_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}/swap-options": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Swap Options
         * @description Séances proposées à la place : autres formes, puis séances voisines.
         */
        get: operations["get_swap_options_api_training_sessions__session_id__swap_options_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}/validate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Validate Training Session
         * @description Valide l'activité choisie explicitement par l'athlète.
         */
        post: operations["validate_training_session_api_training_sessions__session_id__validate_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-sessions/{session_id}/weather-pace": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Weather Pace */
        get: operations["get_weather_pace_api_training_sessions__session_id__weather_pace_get"];
        put?: never;
        /** Post Weather Pace */
        post: operations["post_weather_pace_api_training_sessions__session_id__weather_pace_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-stats": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Training Stats
         * @description Retourne les statistiques réellement effectuées.
         */
        get: operations["get_training_stats_api_training_stats_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-stats/best-efforts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Best Efforts
         * @description Meilleurs temps de l'année en course à pied, avec leur progression mois par mois.
         */
        get: operations["get_best_efforts_api_training_stats_best_efforts_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-stats/climb-efficiency": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Climb Efficiency
         * @description Ta montée : vitesse de montée prévue selon la pente et le cœur, et son évolution.
         */
        get: operations["get_climb_efficiency_api_training_stats_climb_efficiency_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-stats/coros-records": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Coros Records
         * @description Records de course gardés par la montre COROS.
         */
        get: operations["get_coros_records_api_training_stats_coros_records_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-stats/endurance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Endurance
         * @description Tenue sur la durée, sortie longue après sortie longue.
         */
        get: operations["get_endurance_api_training_stats_endurance_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-stats/feeling-load": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Feeling Load
         * @description Charge et notes du check-in jour par jour, avec la remarque du coach.
         */
        get: operations["get_feeling_load_api_training_stats_feeling_load_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-stats/form-projection": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Form Projection
         * @description Forme de fond, fatigue et fraîcheur prévues jusqu'au matin de la course.
         */
        get: operations["get_form_projection_api_training_stats_form_projection_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-stats/load-monitoring": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Load Monitoring
         * @description ACWR (ATL / CTL) et monotonie de la charge des 7 derniers jours.
         */
        get: operations["get_load_monitoring_api_training_stats_load_monitoring_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-stats/predictions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Race Predictions
         * @description Temps prédits par la montre jour par jour (5 km, 10 km, semi, marathon).
         */
        get: operations["get_race_predictions_api_training_stats_predictions_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-stats/recovery-heart-rate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Recovery Heart Rate
         * @description Baisse de FC dans les deux minutes après l'arrêt, sortie après sortie.
         */
        get: operations["get_recovery_heart_rate_api_training_stats_recovery_heart_rate_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-stats/regularity": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Regularity
         * @description Une case par jour (lundi de la première semaine à aujourd'hui) et série en cours.
         */
        get: operations["get_regularity_api_training_stats_regularity_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-stats/sleep-regularity": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Sleep Regularity
         * @description Horaires de coucher et de lever des 14 dernières nuits, et leur régularité.
         */
        get: operations["get_sleep_regularity_api_training_stats_sleep_regularity_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-stats/sleep-stages": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Sleep Stages
         * @description Phases de la nuit qui finit ce jour-là (jour du réveil), lues chez COROS.
         */
        get: operations["get_sleep_stages_api_training_stats_sleep_stages_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-stats/totals": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Totals
         * @description Depuis le début : sorties (sans doublon entre fournisseurs), kilomètres, courses courues.
         */
        get: operations["get_totals_api_training_stats_totals_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/training-stats/trends": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Training Trends
         * @description Tendances semaine par semaine (8 semaines à 10 ans, ou tout l'historique).
         */
        get: operations["get_training_trends_api_training_stats_trends_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/wellness/latest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Latest Wellness */
        get: operations["get_latest_wellness_api_wellness_latest_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/wellness/recovery": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Recovery Assessment
         * @description Expose la synthèse descriptive 7/14/30 jours calculée par le Coach.
         */
        get: operations["get_recovery_assessment_api_wellness_recovery_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/wellness/trends": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Wellness Trends
         * @description Retourne les tendances Wellness récentes.
         */
        get: operations["get_wellness_trends_api_wellness_trends_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        /** AbsencePayload */
        AbsencePayload: {
            /**
             * End Date
             * Format: date
             */
            end_date: string;
            /**
             * Kind
             * @default travel
             * @enum {string}
             */
            kind: "travel" | "work" | "family" | "other";
            /** Limited Minutes */
            limited_minutes?: number | null;
            /** Note */
            note?: string | null;
            /**
             * Start Date
             * Format: date
             */
            start_date: string;
        };
        /** AbsenceResponse */
        AbsenceResponse: {
            /**
             * Cancelled
             * @default 0
             */
            cancelled: number;
            /**
             * End Date
             * Format: date
             */
            end_date: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Kind */
            kind: string;
            /** Limited Minutes */
            limited_minutes: number | null;
            /** Note */
            note: string | null;
            /**
             * Remove From Watch
             * @default []
             */
            remove_from_watch: components["schemas"]["WatchSession"][];
            /**
             * Start Date
             * Format: date
             */
            start_date: string;
        };
        /** AcceptTermsRequest */
        AcceptTermsRequest: {
            /** Version */
            version: number;
        };
        /** AcclimatizationAnswer */
        AcclimatizationAnswer: {
            /** Kind */
            kind: string;
            /** Level */
            level: string;
            /** Lines */
            lines: string[];
            /** Start On */
            start_on: string | null;
            /** Status */
            status: string | null;
            /** Stop On */
            stop_on: string | null;
            /** Summary */
            summary: string;
            /** Title */
            title: string;
        };
        /** AccountResponse */
        AccountResponse: {
            /** Active */
            active: boolean;
            /** Created At */
            created_at?: string | null;
            /** Email */
            email: string;
            /**
             * Is Admin
             * @default false
             */
            is_admin: boolean;
            /** Username */
            username: string;
        };
        /**
         * Activity
         * @description Activité sportive normalisée utilisée par OpenCoach.
         */
        Activity: {
            /** Athlete Max Heart Rate */
            athlete_max_heart_rate?: number | null;
            /** Average Altitude M */
            average_altitude_m?: number | null;
            /** Average Cadence */
            average_cadence?: number | null;
            /** Average Heart Rate */
            average_heart_rate?: number | null;
            /** Average Power W */
            average_power_w?: number | null;
            /** Average Speed Mps */
            average_speed_mps?: number | null;
            /** Average Stance Time Ms */
            average_stance_time_ms?: number | null;
            /** Average Stride M */
            average_stride_m?: number | null;
            /** Average Temperature C */
            average_temperature_c?: number | null;
            /** Average Vertical Oscillation Mm */
            average_vertical_oscillation_mm?: number | null;
            /** Calories */
            calories?: number | null;
            /** Device Name */
            device_name?: string | null;
            /** Distance M */
            distance_m?: number | null;
            /** Elapsed Time Seconds */
            elapsed_time_seconds?: number | null;
            /** Elevation Gain M */
            elevation_gain_m?: number | null;
            /** Elevation Loss M */
            elevation_loss_m?: number | null;
            /** Fatigue Atl */
            fatigue_atl?: number | null;
            /** Feel */
            feel?: number | null;
            /** Fitness Ctl */
            fitness_ctl?: number | null;
            /** Hr Load */
            hr_load?: number | null;
            /** Id */
            id?: string | null;
            /** Intensity */
            intensity?: number | null;
            /** Lactate Threshold Heart Rate */
            lactate_threshold_heart_rate?: number | null;
            /** Max Altitude M */
            max_altitude_m?: number | null;
            /** Max Heart Rate */
            max_heart_rate?: number | null;
            /** Max Speed Mps */
            max_speed_mps?: number | null;
            /** Max Temperature C */
            max_temperature_c?: number | null;
            /** Min Altitude M */
            min_altitude_m?: number | null;
            /** Min Temperature C */
            min_temperature_c?: number | null;
            /** Moving Time Seconds */
            moving_time_seconds?: number | null;
            /** Name */
            name: string;
            /** Provider */
            provider: string;
            /** Provider Activity Id */
            provider_activity_id: string;
            /** Source */
            source?: string | null;
            /** Source File Name */
            source_file_name?: string | null;
            /** Sport Type */
            sport_type: string;
            /**
             * Start At
             * Format: date-time
             */
            start_at: string;
            /** Start At Local */
            start_at_local?: string | null;
            /** Training Load */
            training_load?: number | null;
        };
        /** ActivityDetailAnswer */
        ActivityDetailAnswer: {
            athlete_feel: components["schemas"]["AthleteFeelAnswer"] | null;
            /** Average Cadence */
            average_cadence: number | null;
            /** Average Heart Rate */
            average_heart_rate: number | null;
            /** Average Power W */
            average_power_w: number | null;
            /** Average Speed Mps */
            average_speed_mps: number | null;
            /** Average Stride M */
            average_stride_m: number | null;
            best_efforts: components["schemas"]["BestEffortsAnswer"];
            /** Calories */
            calories: number | null;
            /** Climbs */
            climbs: components["schemas"]["ClimbAnswer"][];
            coach_analysis: components["schemas"]["CoachAnalysisAnswer"] | null;
            /** Coros Detail */
            coros_detail: unknown;
            /** Coros Record */
            coros_record: {
                [key: string]: unknown;
            } | null;
            detail: components["schemas"]["StreamsViewAnswer"];
            /** Device Name */
            device_name: string | null;
            /** Distance M */
            distance_m: number | null;
            /** Elapsed Time Seconds */
            elapsed_time_seconds: number | null;
            /** Elevation Gain M */
            elevation_gain_m: number | null;
            /** Elevation Loss M */
            elevation_loss_m: number | null;
            equipment: components["schemas"]["ActivityEquipmentAnswer"];
            /** Id */
            id: string;
            /** Max Heart Rate */
            max_heart_rate: number | null;
            /** Moving Time Seconds */
            moving_time_seconds: number | null;
            /** Name */
            name: string;
            navigation: components["schemas"]["NavigationAnswer"];
            /** Provider */
            provider: string;
            /** Provider Activity Id */
            provider_activity_id: string;
            race: components["schemas"]["LinkedRaceAnswer"] | null;
            /** Sport Type */
            sport_type: string;
            /** Start At */
            start_at: string;
            /** Start At Local */
            start_at_local: string | null;
            /** Training Load */
            training_load: number | null;
            training_session: components["schemas"]["LinkedSessionAnswer"] | null;
        };
        /** ActivityEquipmentAnswer */
        ActivityEquipmentAnswer: {
            shoe: components["schemas"]["ActivityShoeAnswer"] | null;
            /** Shoe Editable */
            shoe_editable: boolean;
            /** Shoe Options */
            shoe_options: components["schemas"]["ActivityShoeAnswer"][];
            /** Watch */
            watch: string | null;
        };
        /** ActivityNameAnswer */
        ActivityNameAnswer: {
            /** Name */
            name: string;
        };
        /** ActivityNameUpdate */
        ActivityNameUpdate: {
            /** Name */
            name: string;
        };
        /** ActivityPassagesAnswer */
        ActivityPassagesAnswer: {
            route: components["schemas"]["PassageRankingAnswer"] | null;
            /** Segments */
            segments: components["schemas"]["SegmentPassagesAnswer"][];
        };
        /** ActivityRecordsAnswer */
        ActivityRecordsAnswer: {
            /** Records */
            records: components["schemas"]["RecordAnswer"][];
        };
        /** ActivityShoeAnswer */
        ActivityShoeAnswer: {
            /** Active */
            active: boolean;
            /** Brand */
            brand: string | null;
            /** Category */
            category: string | null;
            /** Distance Km */
            distance_km: number;
            /** Id */
            id: string;
            /** Model */
            model: string;
        };
        /** ActivityShoeUpdate */
        ActivityShoeUpdate: {
            /** Shoe Id */
            shoe_id?: string | null;
        };
        /** ActivitySportAnswer */
        ActivitySportAnswer: {
            /** Sport Type */
            sport_type: string;
        };
        /** ActivitySportUpdate */
        ActivitySportUpdate: {
            /** Sport Type */
            sport_type: string;
        };
        /** ActivityWeatherAnswer */
        ActivityWeatherAnswer: {
            /** Available */
            available: boolean;
            /** Location */
            location: string | null;
            weather: components["schemas"]["ActivityWeatherItem"] | null;
        };
        /** ActivityWeatherItem */
        ActivityWeatherItem: {
            /** Apparent Temperature C */
            apparent_temperature_c: number | null;
            /** Humidity Percent */
            humidity_percent: number | null;
            /** Precipitation Mm */
            precipitation_mm: number | null;
            /** Temperature C */
            temperature_c: number | null;
            /** Temperature Max C */
            temperature_max_c: number | null;
            /** Temperature Min C */
            temperature_min_c: number | null;
            /** Weather Code */
            weather_code: number | null;
            /** Wind Direction Deg */
            wind_direction_deg: number | null;
            /** Wind Speed Kmh */
            wind_speed_kmh: number | null;
        };
        /**
         * AdaptationProposalResponse
         * @description Proposition du coach exposée au frontend.
         */
        AdaptationProposalResponse: {
            /** Adaptation Authorized */
            adaptation_authorized: boolean;
            /** Awaiting Athlete Decision */
            awaiting_athlete_decision: boolean;
            /**
             * Checkin Id
             * Format: uuid
             */
            checkin_id: string;
            /** Decision */
            decision: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Reason */
            reason: string;
            /** Recommendation */
            recommendation: string;
        };
        /**
         * AddedStrength
         * @description Séance ajoutée au Plan.
         */
        AddedStrength: {
            /** Date */
            date: string;
            /** Id */
            id: string;
            /** Minutes */
            minutes: number;
        };
        /** AdminAccountResponse */
        AdminAccountResponse: {
            /** Active */
            active: boolean;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Email */
            email: string;
            /** First Name */
            first_name: string | null;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Is Admin */
            is_admin: boolean;
            /** Is Self */
            is_self: boolean;
            /** Last Login At */
            last_login_at: string | null;
            /** Last Name */
            last_name: string | null;
            /** Username */
            username: string | null;
        };
        /** AdminFeedbackList */
        AdminFeedbackList: {
            /** Messages */
            messages: components["schemas"]["AdminFeedbackResponse"][];
            /** Unread */
            unread: number;
        };
        /** AdminFeedbackResponse */
        AdminFeedbackResponse: {
            /** App Version */
            app_version: string | null;
            /** Author */
            author: string;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Kind */
            kind: string;
            /** Message */
            message: string;
            /** Page */
            page: string | null;
            /** Read */
            read: boolean;
            /** Replied At */
            replied_at: string | null;
            /** Reply */
            reply: string | null;
        };
        /** AdminInvitations */
        AdminInvitations: {
            /** Invitations */
            invitations: components["schemas"]["InvitationRow"][];
            /** Requests */
            requests: components["schemas"]["RequestRow"][];
        };
        /** AlternativesAnswer */
        AlternativesAnswer: {
            /** Alternatives */
            alternatives: components["schemas"]["GuidedExercise"][];
        };
        /** AlternativesPayload */
        AlternativesPayload: {
            /**
             * Goal
             * @default runner
             */
            goal: string;
            /**
             * Level
             * @default 2
             */
            level: number;
            /**
             * Minutes
             * @default 30
             */
            minutes: number;
            /** Name */
            name: string;
            /** Previous */
            previous?: string[];
            /**
             * Seed
             * @default 0
             */
            seed: number;
            /** Session */
            session?: string[];
            /** Zones */
            zones?: string[];
        };
        /** ApplyWorkoutRequest */
        ApplyWorkoutRequest: {
            /** Climb Length M */
            climb_length_m?: number | null;
            /** Name */
            name: string;
            /** Points */
            points: [
                number,
                number,
                number
            ][];
            /** Start */
            start: [
                number,
                number
            ];
            /** Warmup Minutes */
            warmup_minutes?: number | null;
        };
        /** AthleteBody */
        AthleteBody: {
            /** Height Cm */
            height_cm?: number | null;
            /** Weight Kg */
            weight_kg?: number | null;
        };
        /** AthleteBodySchema */
        AthleteBodySchema: {
            /** Height Cm */
            height_cm?: number | null;
            /** Weight Kg */
            weight_kg?: number | null;
        };
        /** AthleteEquipment */
        AthleteEquipment: {
            /** Bikes */
            bikes?: components["schemas"]["Bike"][];
            /** Shoes */
            shoes?: components["schemas"]["Shoe"][];
            /** Watches */
            watches?: components["schemas"]["Watch"][];
        };
        /** AthleteEquipmentSchema */
        AthleteEquipmentSchema: {
            /** Bikes */
            bikes?: components["schemas"]["BikeSchema"][];
            /** Shoes */
            shoes?: components["schemas"]["ShoeSchema"][];
            /** Watches */
            watches?: components["schemas"]["WatchSchema"][];
        };
        /** AthleteFeelAnswer */
        AthleteFeelAnswer: {
            /** Label */
            label: string;
            /** Level */
            level: number | null;
            /** Raw */
            raw: string;
            /** Source */
            source: string;
        };
        /** AthleteIdentity */
        AthleteIdentity: {
            /** Avatar */
            avatar?: string | null;
            /**
             * Birth Date
             * @default
             */
            birth_date: string;
            /**
             * First Name
             * @default
             */
            first_name: string;
            /**
             * Gender
             * @default unspecified
             * @enum {string}
             */
            gender: "male" | "female" | "other" | "unspecified";
            /**
             * Last Name
             * @default
             */
            last_name: string;
        };
        /** AthleteIdentitySchema */
        AthleteIdentitySchema: {
            /** Avatar */
            avatar?: string | null;
            /**
             * Birth Date
             * @default
             */
            birth_date: string;
            /**
             * First Name
             * @default
             */
            first_name: string;
            /**
             * Gender
             * @default unspecified
             * @enum {string}
             */
            gender: "male" | "female" | "other" | "unspecified";
            /**
             * Last Name
             * @default
             */
            last_name: string;
        };
        /** AthleteLocation */
        AthleteLocation: {
            /** Latitude */
            latitude?: number | null;
            /** Longitude */
            longitude?: number | null;
            /** Name */
            name?: string | null;
        };
        /** AthleteLocationSchema */
        AthleteLocationSchema: {
            /** Latitude */
            latitude?: number | null;
            /** Longitude */
            longitude?: number | null;
            /** Name */
            name?: string | null;
        };
        /** AthleteNutrition */
        AthleteNutrition: {
            /** Carbohydrates Per Hour */
            carbohydrates_per_hour?: number | null;
            /** Fluids Per Hour */
            fluids_per_hour?: number | null;
            /** Sodium Per Hour */
            sodium_per_hour?: number | null;
        };
        /** AthleteNutritionSchema */
        AthleteNutritionSchema: {
            /** Carbohydrates Per Hour */
            carbohydrates_per_hour?: number | null;
            /** Fluids Per Hour */
            fluids_per_hour?: number | null;
            /** Sodium Per Hour */
            sodium_per_hour?: number | null;
        };
        /** AthletePhysiology */
        AthletePhysiology: {
            heart_rate_zones?: components["schemas"]["HeartRateZones"];
            /** Max Heart Rate */
            max_heart_rate?: number | null;
            /** Resting Heart Rate */
            resting_heart_rate?: number | null;
            /** Threshold Heart Rate 1 */
            threshold_heart_rate_1?: number | null;
            /** Threshold Heart Rate 2 */
            threshold_heart_rate_2?: number | null;
            /** Vma */
            vma?: number | null;
        };
        /** AthletePhysiologySchema */
        AthletePhysiologySchema: {
            heart_rate_zones?: components["schemas"]["HeartRateZonesSchema"];
            /** Max Heart Rate */
            max_heart_rate?: number | null;
            /** Resting Heart Rate */
            resting_heart_rate?: number | null;
            /** Threshold Heart Rate 1 */
            threshold_heart_rate_1?: number | null;
            /** Threshold Heart Rate 2 */
            threshold_heart_rate_2?: number | null;
            /** Vma */
            vma?: number | null;
        };
        /** AthleteProfile */
        AthleteProfile: {
            body?: components["schemas"]["AthleteBody"];
            equipment?: components["schemas"]["AthleteEquipment"];
            identity?: components["schemas"]["AthleteIdentity"];
            location?: components["schemas"]["AthleteLocation"];
            nutrition?: components["schemas"]["AthleteNutrition"];
            physiology?: components["schemas"]["AthletePhysiology"];
            training?: components["schemas"]["AthleteTraining"];
        };
        /** AthleteProfileSchema */
        AthleteProfileSchema: {
            body?: components["schemas"]["AthleteBodySchema"];
            equipment?: components["schemas"]["AthleteEquipmentSchema"];
            identity?: components["schemas"]["AthleteIdentitySchema"];
            location?: components["schemas"]["AthleteLocationSchema"];
            nutrition?: components["schemas"]["AthleteNutritionSchema"];
            physiology?: components["schemas"]["AthletePhysiologySchema"];
            training?: components["schemas"]["AthleteTrainingSchema"];
        };
        /** AthleteTraining */
        AthleteTraining: {
            /** Available Days */
            available_days?: number[];
            /**
             * Experience
             * @default beginner
             * @enum {string}
             */
            experience: "beginner" | "intermediate" | "advanced" | "expert";
            /** Fatigue Threshold */
            fatigue_threshold?: number | null;
            /** Fatigue Tolerance */
            fatigue_tolerance?: ("prudent" | "normal" | "hardened") | null;
            /** Sport Disciplines */
            sport_disciplines?: ("road_running" | "trail_running")[];
            /** Weekly Distance Km */
            weekly_distance_km?: number | null;
            /** Weekly Duration Minutes */
            weekly_duration_minutes?: number | null;
            /** Weekly Sessions */
            weekly_sessions?: number | null;
        };
        /** AthleteTrainingSchema */
        AthleteTrainingSchema: {
            /** Available Days */
            available_days?: number[];
            /**
             * Experience
             * @default beginner
             * @enum {string}
             */
            experience: "beginner" | "intermediate" | "advanced" | "expert";
            /** Fatigue Threshold */
            fatigue_threshold?: number | null;
            /** Fatigue Tolerance */
            fatigue_tolerance?: ("prudent" | "normal" | "hardened") | null;
            /** Sport Disciplines */
            sport_disciplines?: ("road_running" | "trail_running")[];
            /** Weekly Distance Km */
            weekly_distance_km?: number | null;
            /** Weekly Duration Minutes */
            weekly_duration_minutes?: number | null;
            /** Weekly Sessions */
            weekly_sessions?: number | null;
        };
        /** AttachRouteRequest */
        AttachRouteRequest: {
            /**
             * Route Id
             * Format: uuid
             */
            route_id: string;
        };
        /** BackupEncryptionPayload */
        BackupEncryptionPayload: {
            /** Passphrase */
            passphrase: string;
        };
        /** BackupExportPayload */
        BackupExportPayload: {
            /**
             * Enabled
             * @default true
             */
            enabled: boolean;
            /** Folder Path */
            folder_path?: string | null;
            /**
             * Mode
             * @enum {string}
             */
            mode: "smb" | "folder";
            /** Password */
            password?: string | null;
            /**
             * Retention Days
             * @default 30
             */
            retention_days: number;
            /** Smb Host */
            smb_host?: string | null;
            /** Smb Path */
            smb_path?: string | null;
            /** Smb Share */
            smb_share?: string | null;
            /** Smb Username */
            smb_username?: string | null;
        };
        /** BackupResponse */
        BackupResponse: {
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Filename */
            filename: string;
            /** Size Bytes */
            size_bytes: number;
        };
        /** BackupRestoreResponse */
        BackupRestoreResponse: {
            /**
             * Environment Restored
             * @default false
             */
            environment_restored: boolean;
            /** Imported Revision */
            imported_revision: string;
            /** Planning Message */
            planning_message?: string | null;
            /**
             * Planning Session Count
             * @default 0
             */
            planning_session_count: number;
            /**
             * Planning Status
             * @default skipped
             * @enum {string}
             */
            planning_status: "generated" | "already_present" | "skipped" | "failed";
            /** Restored */
            restored: boolean;
            /** Safety Backup Filename */
            safety_backup_filename: string;
        };
        /** BackupStatusResponse */
        BackupStatusResponse: {
            /** Error */
            error: string | null;
            /** Executed At */
            executed_at: string | null;
            /** Filename */
            filename: string | null;
            /**
             * Status
             * @enum {string}
             */
            status: "success" | "failed" | "unknown";
        };
        /** BarcodeItem */
        BarcodeItem: {
            /** Brand */
            brand?: string | null;
            /** Category */
            category?: string | null;
            /** Name */
            name: string;
            /** Size */
            size?: string | null;
            /** Type */
            type: ("shoe" | "bike" | "watch" | "gear") | null;
        };
        /** BarcodeLookup */
        BarcodeLookup: {
            /** Barcode */
            barcode: string;
            item: components["schemas"]["BarcodeItem"] | null;
            /**
             * Source
             * @enum {string}
             */
            source: "mine" | "public" | "unknown" | "unavailable";
        };
        /** BarcodeRemember */
        BarcodeRemember: {
            /** Brand */
            brand?: string | null;
            /** Category */
            category?: string | null;
            /** Name */
            name: string;
            /** Size */
            size?: string | null;
            /**
             * Type
             * @enum {string}
             */
            type: "shoe" | "bike" | "watch" | "gear";
        };
        /** BestEffortsAnswer */
        BestEffortsAnswer: {
            /** Distances */
            distances: components["schemas"]["DistanceEffortAnswer"][];
            /** Power */
            power: components["schemas"]["PowerEffortAnswer"][];
        };
        /** BestEffortsResponse */
        BestEffortsResponse: {
            /** Efforts */
            efforts: components["schemas"]["YearBestResponse"][];
            /** Year */
            year: number;
        };
        /** Bike */
        Bike: {
            /**
             * Active
             * @default true
             */
            active: boolean;
            /**
             * Baseline Distance Km
             * @default 0
             */
            baseline_distance_km: number;
            /** Brand */
            brand?: string | null;
            /** Category */
            category?: string | null;
            /**
             * Distance Km
             * @default 0
             */
            distance_km: number;
            /** Id */
            id: string;
            /** Maintenance Distance Km */
            maintenance_distance_km?: number | null;
            /** Model */
            model: string;
            /**
             * Preferred
             * @default false
             */
            preferred: boolean;
        };
        /** BikeSchema */
        BikeSchema: {
            /**
             * Active
             * @default true
             */
            active: boolean;
            /**
             * Baseline Distance Km
             * @default 0
             */
            baseline_distance_km: number;
            /** Brand */
            brand?: string | null;
            /** Category */
            category?: string | null;
            /**
             * Distance Km
             * @default 0
             */
            distance_km: number;
            /** Id */
            id: string;
            /** Maintenance Distance Km */
            maintenance_distance_km?: number | null;
            /** Model */
            model: string;
            /**
             * Preferred
             * @default false
             */
            preferred: boolean;
        };
        /** BlockItemResponse */
        BlockItemResponse: {
            /** Key */
            key: string;
            /** Label */
            label: string;
            /** Text */
            text: string;
            /** Trend */
            trend: string;
        };
        /** BlockReviewResponse */
        BlockReviewResponse: {
            /**
             * End
             * Format: date
             */
            end: string;
            /** Headline */
            headline: string;
            /** Items */
            items: components["schemas"]["BlockItemResponse"][];
            /** Next Text */
            next_text: string;
            /** Next Title */
            next_title: string;
            /** Show On Today */
            show_on_today: boolean;
            /**
             * Start
             * Format: date
             */
            start: string;
            /** Summary */
            summary: string;
            /** Weeks */
            weeks: number;
        };
        /**
         * BodySide
         * @description Latéralité d'une gêne ou douleur.
         * @enum {string}
         */
        BodySide: "left" | "right" | "both" | "center" | "not_applicable";
        /** BreathingAnswer */
        BreathingAnswer: {
            /** Exercises */
            exercises: components["schemas"]["BreathingItem"][];
            /** Running Tips */
            running_tips: components["schemas"]["RunningTipItem"][];
        };
        /** BreathingItem */
        BreathingItem: {
            /** Exhale */
            exhale: number;
            /** Focus */
            focus: string;
            /** Hold */
            hold: number;
            /** Hold After */
            hold_after: number;
            /** How */
            how: string;
            /** Inhale */
            inhale: number;
            /** Key */
            key: string;
            /** Minutes */
            minutes: number;
            /** Name */
            name: string;
        };
        /**
         * BrowserProblem
         * @description Erreur survenue dans l'interface.
         */
        BrowserProblem: {
            /**
             * Build
             * @default
             */
            build: string;
            /**
             * Device
             * @default
             */
            device: string;
            /** Message */
            message: string;
            /**
             * Page
             * @default
             */
            page: string;
            /**
             * Stack
             * @default
             */
            stack: string;
        };
        /** CatalogExerciseItem */
        CatalogExerciseItem: {
            /** Aliases */
            aliases: string[];
            /** Avoid */
            avoid: string | null;
            /** Breath */
            breath: string;
            /** Dose */
            dose: string;
            /** Easier */
            easier: string | null;
            /** Equipment */
            equipment: string[];
            /** Harder */
            harder: string | null;
            /** How */
            how: string | null;
            /** Impact */
            impact: boolean;
            /** Joints */
            joints: string[];
            /** Level */
            level: number;
            /** Muscles */
            muscles: {
                [key: string]: number;
            };
            /** Name */
            name: string;
            /** Pattern */
            pattern: string;
            /** Primary */
            primary: string[];
            /** Tags */
            tags: string[];
            /** Unilateral */
            unilateral: boolean;
        };
        /** CatalogLabels */
        CatalogLabels: {
            /** Equipment */
            equipment: {
                [key: string]: string;
            };
            /** Joints */
            joints: {
                [key: string]: string;
            };
            /** Levels */
            levels: {
                [key: string]: string;
            };
            /** Muscles */
            muscles: {
                [key: string]: string;
            };
            /** Patterns */
            patterns: {
                [key: string]: string;
            };
            /** Tags */
            tags: {
                [key: string]: string;
            };
        };
        /** CertificateInfo */
        CertificateInfo: {
            /** Content Type */
            content_type: string;
            /** File Name */
            file_name: string;
            /** Size Bytes */
            size_bytes: number;
        };
        /** ChangeAnswer */
        ChangeAnswer: {
            other: components["schemas"]["ChangeSessionAnswer"] | null;
            session: components["schemas"]["ChangeSessionAnswer"];
            /** Watch Manual */
            watch_manual: string[];
            /** Watch Remove */
            watch_remove: components["schemas"]["WatchRemoval"][];
            /** Watch Updated */
            watch_updated: string[];
        };
        /** ChangeOptionAnswer */
        ChangeOptionAnswer: {
            /** Date */
            date: string;
            /** Kind */
            kind: string;
            other: components["schemas"]["ChangeSessionAnswer"] | null;
            /** Planned Types */
            planned_types: string[];
            /** Recommended */
            recommended: boolean;
            /** Score */
            score: number | null;
            /** Warnings */
            warnings: string[];
        };
        /** ChangeOptionsAnswer */
        ChangeOptionsAnswer: {
            /** Cancel Recommended */
            cancel_recommended: boolean;
            /** Options */
            options: components["schemas"]["ChangeOptionAnswer"][];
            session: components["schemas"]["ChangeSessionAnswer"];
            /** Unavailable */
            unavailable: boolean;
        };
        /** ChangePinRequest */
        ChangePinRequest: {
            /** Current Pin */
            current_pin: string;
            /** New Pin */
            new_pin: string;
        };
        /** ChangePinResponse */
        ChangePinResponse: {
            /** Changed */
            changed: boolean;
        };
        /** ChangeSessionAnswer */
        ChangeSessionAnswer: {
            /** Date */
            date: string;
            /** Duration Minutes */
            duration_minutes: number;
            /** Id */
            id: string;
            /** Major */
            major: boolean;
            /** On Watch */
            on_watch: boolean;
            /** Title */
            title: string;
        };
        /** ChartPointAnswer */
        ChartPointAnswer: {
            /** Adjusted Pace Seconds Per Km */
            adjusted_pace_seconds_per_km: number | null;
            /** Altitude M */
            altitude_m: number | null;
            /** Cadence */
            cadence: number | null;
            /** Distance M */
            distance_m: number | null;
            /** Heart Rate */
            heart_rate: number | null;
            /** Latitude */
            latitude: number | null;
            /** Longitude */
            longitude: number | null;
            /** Pace Seconds Per Km */
            pace_seconds_per_km: number | null;
            /** Power */
            power: number | null;
            /** Time Seconds */
            time_seconds: number;
        };
        /** ChatPayload */
        ChatPayload: {
            /** Conversation Id */
            conversation_id?: string | null;
            /** Message */
            message: string;
            page?: components["schemas"]["PagePayload"] | null;
        };
        /** Chrono */
        Chrono: {
            /** Applied */
            applied: boolean;
            /** Current Vma */
            current_vma: number | null;
            /** Distance Km */
            distance_km: number;
            /** Time Minutes */
            time_minutes: number;
            /** Vma */
            vma: number | null;
        };
        /** ClimbAnswer */
        ClimbAnswer: {
            /** Adjusted Pace Seconds Per Km */
            adjusted_pace_seconds_per_km: number | null;
            /** Average Heart Rate */
            average_heart_rate: number | null;
            /** Distance M */
            distance_m: number;
            /** Duration Seconds */
            duration_seconds: number;
            /** Elevation M */
            elevation_m: number;
            /** End Distance M */
            end_distance_m: number;
            /** Grade Percent */
            grade_percent: number;
            /** Kind */
            kind: string;
            /** Pace Seconds Per Km */
            pace_seconds_per_km: number | null;
            /** Start Distance M */
            start_distance_m: number;
            /** Vertical Speed M Per Hour */
            vertical_speed_m_per_hour: number | null;
        };
        /** ClimbRouteRequest */
        ClimbRouteRequest: {
            /** Name */
            name: string;
            /** Points */
            points: [
                number,
                number,
                number
            ][];
            /** Start */
            start: [
                number,
                number
            ];
        };
        /** ClimbWorkoutRequest */
        ClimbWorkoutRequest: {
            /** Climb Length M */
            climb_length_m?: number | null;
            /** Name */
            name: string;
            /** Points */
            points: [
                number,
                number,
                number
            ][];
            /**
             * Session Id
             * Format: uuid
             */
            session_id: string;
            /** Start */
            start: [
                number,
                number
            ];
        };
        /** CoachAnalysisAnswer */
        CoachAnalysisAnswer: {
            /** Advice */
            advice: string[];
            /** Metrics */
            metrics: {
                [key: string]: number | null;
            };
            /** Observations */
            observations: string[];
            /** Split Observation */
            split_observation: string | null;
            /** Summary */
            summary: string;
        };
        /** CoachDecisionResponse */
        CoachDecisionResponse: {
            /** Action */
            action: string;
            /** Reason */
            reason: string;
        };
        /** CoachNextSessionResponse */
        CoachNextSessionResponse: {
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Duration Minutes */
            duration_minutes?: number | null;
            /** Id */
            id?: string | null;
            /** Title */
            title: string;
        };
        /**
         * CoachNoteResponse
         * @description Le mot du coach après la séance (débriefs depuis 1.47.0).
         */
        CoachNoteResponse: {
            /** Form */
            form?: string | null;
            /** Headline */
            headline: string;
            next_session?: components["schemas"]["CoachNextSessionResponse"] | null;
            /** Next Step */
            next_step?: string | null;
            /**
             * Points
             * @default []
             */
            points: string[];
            /** Race */
            race?: string | null;
            /** Status */
            status: string;
            /** Summary */
            summary?: string | null;
        };
        /** CoachReadinessResponse */
        CoachReadinessResponse: {
            /** Critical Count */
            critical_count: number;
            /** Data Age Days */
            data_age_days: number;
            /** Data Status */
            data_status: string;
            /** Level */
            level: string;
            /** Score */
            score: number;
            /** Signals */
            signals: components["schemas"]["CoachReadinessSignalResponse"][];
            /**
             * Source Date
             * Format: date
             */
            source_date: string;
            /** Training Constraints */
            training_constraints: string[];
            /** Warning Count */
            warning_count: number;
        };
        /**
         * CoachReadinessSignalResponse
         * @description Signal individuel ayant participé au Readiness.
         */
        CoachReadinessSignalResponse: {
            /** Current Value */
            current_value: number | null;
            /** Level */
            level: string;
            /** Metric */
            metric: string;
            /** Note */
            note?: string | null;
            /** Reason */
            reason: string;
            /** Reference Value */
            reference_value: number | null;
        };
        /**
         * CoachRecentLoadAssessmentResponse
         * @description Synthèse des signaux de charge récente.
         */
        CoachRecentLoadAssessmentResponse: {
            /** Has Broken Rest */
            has_broken_rest: boolean;
            /** Has Critical */
            has_critical: boolean;
            /** Has Overload */
            has_overload: boolean;
            /** Has Warning */
            has_warning: boolean;
            /** Signals */
            signals: components["schemas"]["CoachRecentLoadSignalResponse"][];
        };
        /**
         * CoachRecentLoadResponse
         * @description Synthèse de la charge d'entraînement récente.
         */
        CoachRecentLoadResponse: {
            /** Above Plan Days */
            above_plan_days: number;
            /** Actual Load Total */
            actual_load_total: number;
            /** Analyzed Days */
            analyzed_days: number;
            /** Below Plan Days */
            below_plan_days: number;
            /** Broken Rest Days */
            broken_rest_days: number;
            /** Has Training History */
            has_training_history: boolean;
            /** Load Delta Total */
            load_delta_total: number;
            /** Load Ratio */
            load_ratio: number | null;
            /** On Plan Days */
            on_plan_days: number;
            /** Planned Load Total */
            planned_load_total: number;
            /** Respected Rest Days */
            respected_rest_days: number;
        };
        /**
         * CoachRecentLoadSignalResponse
         * @description Signal métier dérivé de la charge récente.
         */
        CoachRecentLoadSignalResponse: {
            /** Kind */
            kind: string;
            /** Level */
            level: string;
            /** Reason */
            reason: string;
        };
        /**
         * CoachSessionDecisionResponse
         * @description Décision du coach associée à une séance.
         */
        CoachSessionDecisionResponse: {
            decision: components["schemas"]["CoachDecisionResponse"];
            session: components["schemas"]["CoachSessionResponse"] | null;
        };
        /** CoachSessionResponse */
        CoachSessionResponse: {
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Description */
            description: string;
            /** Distance Km */
            distance_km: number | null;
            /** Duration Minutes */
            duration_minutes: number;
            /** Elevation Gain M */
            elevation_gain_m: number | null;
            /** Heart Rate Zone */
            heart_rate_zone: string | null;
            /** Id */
            id: string | null;
            /** Intensity */
            intensity: string;
            /** Sport Type */
            sport_type: string;
            /** Status */
            status: string;
            /** Title */
            title: string;
            /** Type */
            type: string;
        };
        /** CoachTodayResponse */
        CoachTodayResponse: {
            /**
             * Briefing
             * @default []
             */
            briefing: string[];
            /** Data Warning */
            data_warning: string | null;
            /**
             * Date
             * Format: date
             */
            date: string;
            readiness: components["schemas"]["CoachReadinessResponse"];
            recent_load: components["schemas"]["CoachRecentLoadResponse"] | null;
            recent_load_assessment: components["schemas"]["CoachRecentLoadAssessmentResponse"] | null;
            /** Recovery */
            recovery?: {
                [key: string]: unknown;
            } | null;
            /** Session Decisions */
            session_decisions: components["schemas"]["CoachSessionDecisionResponse"][];
            weekly_assessment: components["schemas"]["CoachWeeklyAssessmentResponse"];
            weekly_debrief: components["schemas"]["CoachWeeklyDebriefResponse"] | null;
            weekly_plan: components["schemas"]["CoachWeeklyPlanResponse"] | null;
        };
        /**
         * CoachTrajectoryRaceResponse
         * @description Course planifiée affichée sur la trajectoire.
         */
        CoachTrajectoryRaceResponse: {
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Distance Km */
            distance_km?: number | null;
            /** Elevation Gain M */
            elevation_gain_m?: number | null;
            /** Name */
            name: string;
            /** Priority */
            priority: string;
        };
        /**
         * CoachTrajectoryResponse
         * @description Progression continue jusqu'à la prochaine course principale.
         */
        CoachTrajectoryResponse: {
            /**
             * Preparation Start Date
             * Format: date
             */
            preparation_start_date: string;
            /**
             * Races
             * @default []
             */
            races: components["schemas"]["CoachTrajectoryRaceResponse"][];
            /**
             * Target Race Date
             * Format: date
             */
            target_race_date: string;
            /** Target Race Name */
            target_race_name: string;
            /** Weeks */
            weeks: components["schemas"]["CoachTrajectoryWeekResponse"][];
        };
        /**
         * CoachTrajectoryWeekResponse
         * @description Une semaine de progression OpenCoach.
         */
        CoachTrajectoryWeekResponse: {
            /** Focus Race Date */
            focus_race_date?: string | null;
            /** Focus Race Name */
            focus_race_name?: string | null;
            /**
             * Focus Race Primary
             * @default false
             */
            focus_race_primary: boolean;
            /** Load Max */
            load_max: number;
            /** Load Min */
            load_min: number;
            /** Long Run Elevation Gain M */
            long_run_elevation_gain_m?: number | null;
            /**
             * Long Run Rehearsal
             * @default false
             */
            long_run_rehearsal: boolean;
            /** Long Run Target Minutes */
            long_run_target_minutes?: number | null;
            /** Mode */
            mode: string;
            /** Phase */
            phase: string;
            /** Phase Week Index */
            phase_week_index: number;
            /**
             * Race Week
             * @default false
             */
            race_week: boolean;
            /** Target Duration Minutes */
            target_duration_minutes?: number | null;
            /** Target Load */
            target_load: number;
            /**
             * Week End
             * Format: date
             */
            week_end: string;
            /**
             * Week Start
             * Format: date
             */
            week_start: string;
            /** Week Type */
            week_type: string;
            /**
             * Weekend Shock
             * @default false
             */
            weekend_shock: boolean;
        };
        /**
         * CoachWeeklyAssessmentResponse
         * @description Évaluation de la trajectoire hebdomadaire du Coach.
         */
        CoachWeeklyAssessmentResponse: {
            /** Actual Load To Date */
            actual_load_to_date: number;
            /** Adaptation Direction */
            adaptation_direction: string | null;
            /** Adaptation Opportunity */
            adaptation_opportunity: boolean;
            /** Analysis */
            analysis: string;
            /** Headline */
            headline: string;
            /** History Confidence */
            history_confidence: number;
            /** History Confidence Level */
            history_confidence_level: string;
            /** History Window Days */
            history_window_days: number;
            /** Instruction */
            instruction: string;
            /** Projected Gap */
            projected_gap: number | null;
            /** Projected Gap Percent */
            projected_gap_percent: number | null;
            /** Projected Week Load */
            projected_week_load: number;
            /** Remaining Days */
            remaining_days: number;
            /** Remaining Planned Load */
            remaining_planned_load: number;
            /** Remaining Sessions Count */
            remaining_sessions_count: number;
            /** Status */
            status: string;
            /** Target Load */
            target_load: number | null;
        };
        /**
         * CoachWeeklyDebriefResponse
         * @description Synthèse d'un débrief hebdomadaire clôturé.
         */
        CoachWeeklyDebriefResponse: {
            /** Actual Duration Minutes */
            actual_duration_minutes: number;
            /** Actual Load */
            actual_load: number;
            /** Adaptation Direction */
            adaptation_direction: string;
            /** Adherence Score */
            adherence_score: number | null;
            /** Analysis */
            analysis: string;
            /**
             * Compensated Sessions
             * @default 0
             */
            compensated_sessions: number;
            /** Completed Sessions */
            completed_sessions: number;
            /** Completion Ratio */
            completion_ratio: number | null;
            /** Duration Ratio */
            duration_ratio: number | null;
            /** Duration Score */
            duration_score: number | null;
            /** Headline */
            headline: string;
            /** Intensity Score */
            intensity_score: number | null;
            /** Key Sessions Score */
            key_sessions_score: number | null;
            /** Load Ratio */
            load_ratio: number | null;
            /** Load Score */
            load_score: number | null;
            /** Overall Score */
            overall_score: number | null;
            /** Planned Duration Minutes */
            planned_duration_minutes: number;
            /** Planned Load */
            planned_load: number;
            /** Planned Sessions */
            planned_sessions: number;
            /** Skipped Sessions */
            skipped_sessions: number;
            /** Strengths */
            strengths: string[];
            /** Supplementary Sessions */
            supplementary_sessions: number;
            /** Verdict */
            verdict: string;
            /** Warnings */
            warnings: string[];
            /**
             * Week End
             * Format: date
             */
            week_end: string;
            /**
             * Week Start
             * Format: date
             */
            week_start: string;
        };
        /**
         * CoachWeeklyPlanResponse
         * @description Intention persistée du plan hebdomadaire OpenCoach.
         */
        CoachWeeklyPlanResponse: {
            /** Phase */
            phase: string;
            /** Phase Week Index */
            phase_week_index: number;
            /**
             * Week End
             * Format: date
             */
            week_end: string;
            /**
             * Week Start
             * Format: date
             */
            week_start: string;
            /** Week Type */
            week_type: string | null;
        };
        /** CompareCandidatesAnswer */
        CompareCandidatesAnswer: {
            /** Recent */
            recent: components["schemas"]["CompareCardAnswer"][];
            /** Same Place */
            same_place: components["schemas"]["CompareCardAnswer"][];
        };
        /** CompareCardAnswer */
        CompareCardAnswer: {
            /** Average Cadence */
            average_cadence: number | null;
            /** Average Heart Rate */
            average_heart_rate: number | null;
            /** Date */
            date: string;
            /** Distance Km */
            distance_km: number | null;
            /** Elevation Gain M */
            elevation_gain_m: number | null;
            /** Id */
            id: string;
            /** Moving Seconds */
            moving_seconds: number | null;
            /** Name */
            name: string;
            /** Pace S Per Km */
            pace_s_per_km: number | null;
            /** Provider */
            provider: string;
            /** Provider Activity Id */
            provider_activity_id: string;
            /** Sport Type */
            sport_type: string;
        };
        /** ComparePointAnswer */
        ComparePointAnswer: {
            /** Gap S */
            gap_s: number | null;
            /** Hr A */
            hr_a: number | null;
            /** Hr B */
            hr_b: number | null;
            /** Km */
            km: number;
            /** Pace A */
            pace_a: number | null;
            /** Pace B */
            pace_b: number | null;
        };
        /** CompareSegmentAnswer */
        CompareSegmentAnswer: {
            /** Elevation M */
            elevation_m: number | null;
            /** End Km */
            end_km: number;
            /** Kind */
            kind: string;
            /** Seconds A */
            seconds_a: number;
            /** Seconds B */
            seconds_b: number;
            /** Start Km */
            start_km: number;
        };
        /** ComparisonAnswer */
        ComparisonAnswer: {
            a: components["schemas"]["CompareCardAnswer"];
            b: components["schemas"]["CompareCardAnswer"];
            /** Points */
            points: components["schemas"]["ComparePointAnswer"][];
            /** Same Route */
            same_route: boolean;
            /** Segments */
            segments: components["schemas"]["CompareSegmentAnswer"][];
            /** Summary */
            summary: string;
        };
        /** ConsumedItem */
        ConsumedItem: {
            /**
             * Product Id
             * Format: uuid
             */
            product_id: string;
            /** Servings */
            servings: number;
        };
        /** ConsumptionInput */
        ConsumptionInput: {
            /** Items */
            items: components["schemas"]["ConsumedItem"][];
        };
        /** ConversationResponse */
        ConversationResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Messages */
            messages: components["schemas"]["MessageResponse"][];
            /** Title */
            title: string;
            /**
             * Updated At
             * Format: date-time
             */
            updated_at: string;
        };
        /** ConversationSummary */
        ConversationSummary: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
            /**
             * Updated At
             * Format: date-time
             */
            updated_at: string;
        };
        /** CorosSettingsUpdate */
        CorosSettingsUpdate: {
            /** Categories */
            categories: {
                [key: string]: boolean;
            };
            /**
             * Enabled
             * @default true
             */
            enabled: boolean;
            /**
             * Sync Interval Hours
             * @default 12
             */
            sync_interval_hours: number;
        };
        /** CorosWorkoutPushRequest */
        CorosWorkoutPushRequest: {
            /**
             * Confirmed No Duplicate
             * @default false
             */
            confirmed_no_duplicate: boolean;
        };
        /** DailyCheckInHistoryDay */
        DailyCheckInHistoryDay: {
            /**
             * Day
             * Format: date
             */
            day: string;
            /** Energy Rating */
            energy_rating?: number | null;
            /**
             * Illness
             * @default false
             */
            illness: boolean;
            /** Pain Wellness Rating */
            pain_wellness_rating?: number | null;
            /**
             * Unavailable
             * @default false
             */
            unavailable: boolean;
        };
        /**
         * DailyCheckInPayload
         * @description Données saisies par l'athlète.
         */
        DailyCheckInPayload: {
            /** Energy Rating */
            energy_rating: number;
            /**
             * Illness
             * @default false
             */
            illness: boolean;
            /** Note */
            note?: string | null;
            /**
             * Pain Locations
             * @default []
             */
            pain_locations: components["schemas"]["PainLocationPayload"][];
            /** Pain Wellness Rating */
            pain_wellness_rating: number;
            /**
             * Unavailable
             * @default false
             */
            unavailable: boolean;
        };
        /**
         * DailyCheckInResponse
         * @description Check-in quotidien exposé par l'API.
         */
        DailyCheckInResponse: {
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Energy Rating */
            energy_rating: number;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Illness */
            illness: boolean;
            /** Note */
            note: string | null;
            /** Pain Locations */
            pain_locations: components["schemas"]["PainLocationResponse"][];
            /** Pain Wellness Rating */
            pain_wellness_rating: number;
            /** Unavailable */
            unavailable: boolean;
        };
        /**
         * DailyCheckInStateResponse
         * @description État complet du dialogue quotidien.
         */
        DailyCheckInStateResponse: {
            adaptation?: components["schemas"]["AdaptationProposalResponse"] | null;
            checkin: components["schemas"]["DailyCheckInResponse"];
            /**
             * Planned Sessions
             * @default []
             */
            planned_sessions: components["schemas"]["PlannedSessionResponse"][];
        };
        /** DailyReadinessResponse */
        DailyReadinessResponse: {
            /** Critical Count */
            critical_count: number;
            /** Fatigue Atl */
            fatigue_atl: number | null;
            /** Fitness Ctl */
            fitness_ctl: number | null;
            /** Level */
            level: string;
            /** Score */
            score: number;
            /** Signals */
            signals: components["schemas"]["ReadinessSignalResponse"][];
            /** Training Balance */
            training_balance: number | null;
            /** Training Constraints */
            training_constraints: string[];
            /** Warning Count */
            warning_count: number;
        };
        /** DeclarePayload */
        DeclarePayload: {
            /**
             * Expected End Date
             * Format: date
             */
            expected_end_date: string;
            /**
             * Kind
             * @enum {string}
             */
            kind: "injury" | "illness";
            /** Notes */
            notes?: string | null;
            /**
             * Start Date
             * Format: date
             */
            start_date: string;
        };
        /** DeleteMyAccountRequest */
        DeleteMyAccountRequest: {
            /** Confirm */
            confirm: boolean;
            /** Pin */
            pin: string;
        };
        /** DetailStatusAnswer */
        DetailStatusAnswer: {
            /** Status */
            status: string;
        };
        /** DistanceEffortAnswer */
        DistanceEffortAnswer: {
            /** Average Heart Rate */
            average_heart_rate: number | null;
            /** Distance M */
            distance_m: number;
            /** Duration Seconds */
            duration_seconds: number;
            /** Label */
            label: string;
            /** Pace Seconds Per Km */
            pace_seconds_per_km: number;
            /** Start Distance M */
            start_distance_m: number;
        };
        /** DocumentFileInfo */
        DocumentFileInfo: {
            /** Content Type */
            content_type: string;
            /** File Name */
            file_name: string;
            /** Side */
            side: string;
            /** Size Bytes */
            size_bytes: number;
        };
        /** DocumentResponse */
        DocumentResponse: {
            /** Expires On */
            expires_on: string | null;
            /** Fields */
            fields: {
                [key: string]: string;
            };
            /** Files */
            files: components["schemas"]["DocumentFileInfo"][];
            /** Kind */
            kind: string;
            /** Label */
            label: string;
            /** Status */
            status: string;
        };
        /** DocumentUpdate */
        DocumentUpdate: {
            /** Expires On */
            expires_on?: string | null;
            /**
             * Fields
             * @default {}
             */
            fields: {
                [key: string]: string | null;
            };
        };
        /** DocumentsResponse */
        DocumentsResponse: {
            emergency: components["schemas"]["DocumentResponse"] | null;
            identity: components["schemas"]["DocumentResponse"] | null;
            /** Identity Types */
            identity_types: {
                [key: string]: string;
            };
            licence: components["schemas"]["DocumentResponse"] | null;
        };
        /** DonePayload */
        DonePayload: {
            /** Exercises */
            exercises: components["schemas"]["PlannedExercise"][];
            /** Saved Id */
            saved_id?: string | null;
            /** Title */
            title: string;
        };
        /** DrillRoutineItem */
        DrillRoutineItem: {
            /** Change Seconds */
            change_seconds: number;
            /** Exercises */
            exercises: components["schemas"]["GuidedExercise"][];
            /** Focus */
            focus: string;
            /** Key */
            key: string;
            /** Minutes */
            minutes: number;
            /** Name */
            name: string;
        };
        /** DrillsAnswer */
        DrillsAnswer: {
            /** Routines */
            routines: components["schemas"]["DrillRoutineItem"][];
        };
        /** EditionAnswer */
        EditionAnswer: {
            /** Date */
            date: string;
            /** Distance Km */
            distance_km: number;
            /** Elevation Gain M */
            elevation_gain_m: number | null;
            /** Id */
            id: string;
            /** Name */
            name: string;
            /** Ranking */
            ranking: number | null;
            /** Status */
            status: string;
            /** Time Minutes */
            time_minutes: number | null;
        };
        /** EnduranceOutingResponse */
        EnduranceOutingResponse: {
            /**
             * Day
             * Format: date
             */
            day: string;
            /** Drift Percent */
            drift_percent: number;
            /** Hot */
            hot: boolean;
            /** Minutes */
            minutes: number;
            /** Temperature C */
            temperature_c?: number | null;
        };
        /** EnduranceResponse */
        EnduranceResponse: {
            /**
             * Attention
             * @default false
             */
            attention: boolean;
            /** Message */
            message?: string | null;
            /** Outings */
            outings: components["schemas"]["EnduranceOutingResponse"][];
            /** Previous Percent */
            previous_percent?: number | null;
            /** Recent Percent */
            recent_percent?: number | null;
        };
        /** EntryCreate */
        EntryCreate: {
            /** Amount Eur */
            amount_eur?: number | null;
            /** Expires On */
            expires_on?: string | null;
            /**
             * Finished
             * @default false
             */
            finished: boolean;
            /**
             * Kind
             * @enum {string}
             */
            kind: "shoe" | "bike" | "watch" | "gear" | "race" | "nutrition" | "other";
            /** Label */
            label?: string | null;
            new_item?: components["schemas"]["NewItem"] | null;
            /** Notes */
            notes?: string | null;
            /** Purchased On */
            purchased_on?: string | null;
            /** Ref Id */
            ref_id?: string | null;
            /** Servings */
            servings?: number | null;
        };
        /** EntryUpdate */
        EntryUpdate: {
            /** Amount Eur */
            amount_eur?: number | null;
            /** Expires On */
            expires_on?: string | null;
            /**
             * Finished
             * @default false
             */
            finished: boolean;
            /** Label */
            label?: string | null;
            /** Notes */
            notes?: string | null;
            /** Purchased On */
            purchased_on?: string | null;
            /** Servings */
            servings?: number | null;
        };
        /** ExerciseCatalogAnswer */
        ExerciseCatalogAnswer: {
            /** Exercises */
            exercises: components["schemas"]["CatalogExerciseItem"][];
            labels: components["schemas"]["CatalogLabels"];
        };
        /** ExtendPayload */
        ExtendPayload: {
            /**
             * End Date
             * Format: date
             */
            end_date: string;
        };
        /** FeedbackPayload */
        FeedbackPayload: {
            /** App Version */
            app_version?: string | null;
            /**
             * Kind
             * @enum {string}
             */
            kind: "problem" | "idea";
            /** Message */
            message: string;
            /** Page */
            page?: string | null;
        };
        /** FeedbackResponse */
        FeedbackResponse: {
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Kind */
            kind: string;
            /** Message */
            message: string;
            /** Page */
            page: string | null;
            /** Replied At */
            replied_at: string | null;
            /** Reply */
            reply: string | null;
        };
        /** FeelingLoadDayResponse */
        FeelingLoadDayResponse: {
            /**
             * Day
             * Format: date
             */
            day: string;
            /** Energy */
            energy?: number | null;
            /** Load */
            load: number;
            /** Wellness */
            wellness?: number | null;
        };
        /** FeelingLoadResponse */
        FeelingLoadResponse: {
            /**
             * Attention
             * @default false
             */
            attention: boolean;
            /** Days */
            days: components["schemas"]["FeelingLoadDayResponse"][];
            /** Insight */
            insight?: string | null;
        };
        /** FeelingPayload */
        FeelingPayload: {
            /** Exercises */
            exercises?: string[];
            /** Feeling */
            feeling: string;
            /** Title */
            title: string;
        };
        /** FieldTestAnswer */
        FieldTestAnswer: {
            /** Applied */
            applied: boolean;
            /** Changes */
            changes?: string[];
            /** Current Threshold Heart Rate */
            current_threshold_heart_rate: number | null;
            /** Current Vma Kmh */
            current_vma_kmh: number | null;
            /** Metric */
            metric: string;
            result?: components["schemas"]["FieldTestResultAnswer"];
            /** Status */
            status: string;
            /** Test */
            test: string;
            /** Title */
            title: string;
        };
        /** FieldTestResultAnswer */
        FieldTestResultAnswer: {
            /** Distance M */
            distance_m: number | null;
            /** Max Heart Rate */
            max_heart_rate: number | null;
            /** Threshold Heart Rate */
            threshold_heart_rate: number | null;
            /** Threshold Pace Seconds Per Km */
            threshold_pace_seconds_per_km: number | null;
            /** Vma Kmh */
            vma_kmh: number | null;
        };
        /** FieldTestScheduled */
        FieldTestScheduled: {
            /** Session Id */
            session_id: string;
        };
        /** FileImportAnswer */
        FileImportAnswer: {
            /** Activity Id */
            activity_id: string;
            /** Created */
            created: boolean;
            /** Linked Race */
            linked_race: boolean;
            /** Message */
            message: string;
            /** Name */
            name: string;
            /** Provider */
            provider: string;
            /** Provider Activity Id */
            provider_activity_id: string;
        };
        /** FinalCheckPayload */
        FinalCheckPayload: {
            /** Clearance Confirmed */
            clearance_confirmed?: boolean | null;
            /** Feels Ready */
            feels_ready: boolean;
            /** Symptoms Free */
            symptoms_free: boolean;
        };
        /** FitnessPointResponse */
        FitnessPointResponse: {
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Threshold Pace Seconds Per Km */
            threshold_pace_seconds_per_km: number | null;
            /** Vo2Max */
            vo2max: number | null;
        };
        /** FormAbsenceResponse */
        FormAbsenceResponse: {
            /**
             * End
             * Format: date
             */
            end: string;
            /**
             * Start
             * Format: date
             */
            start: string;
        };
        /** FormPointResponse */
        FormPointResponse: {
            /** Atl */
            atl: number;
            /** Ctl */
            ctl: number;
            /**
             * Day
             * Format: date
             */
            day: string;
            /** Projected */
            projected: boolean;
            /** Tsb */
            tsb: number;
        };
        /** FormProjectionResponse */
        FormProjectionResponse: {
            /** Absences */
            absences: components["schemas"]["FormAbsenceResponse"][];
            /** Atl Now */
            atl_now: number;
            /** Atl Race */
            atl_race: number;
            /** Ctl Now */
            ctl_now: number;
            /** Ctl Race */
            ctl_race: number;
            /** Level */
            level: string;
            /** Other Races */
            other_races: components["schemas"]["FormRaceResponse"][];
            /** Points */
            points: components["schemas"]["FormPointResponse"][];
            /** Primary */
            primary: boolean;
            /**
             * Race Date
             * Format: date
             */
            race_date: string;
            /**
             * Race Id
             * Format: uuid
             */
            race_id: string;
            /** Race Name */
            race_name: string;
            /**
             * Start Day
             * Format: date
             */
            start_day: string;
            /** Text */
            text: string;
            /** Title */
            title: string;
            /**
             * Today
             * Format: date
             */
            today: string;
            /** Tsb Now */
            tsb_now: number;
            /** Tsb Race */
            tsb_race: number;
        };
        /** FormRaceResponse */
        FormRaceResponse: {
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Name */
            name: string;
        };
        /** GearInput */
        GearInput: {
            /**
             * Active
             * @default true
             */
            active: boolean;
            /** Band Level */
            band_level?: ("light" | "medium" | "strong" | "extra") | null;
            /** Brand */
            brand?: string | null;
            /** Category */
            category: string;
            /** Load Kg */
            load_kg?: number | null;
            /** Name */
            name: string;
            /** Notes */
            notes?: string | null;
            /** Size */
            size?: string | null;
        };
        /** GearResponse */
        GearResponse: {
            /** Active */
            active: boolean;
            /** Band Level */
            band_level?: string | null;
            /** Brand */
            brand: string | null;
            /** Category */
            category: string;
            /** Category Label */
            category_label: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Load Kg */
            load_kg?: number | null;
            /** Name */
            name: string;
            /** Notes */
            notes: string | null;
            /** Size */
            size?: string | null;
        };
        /** GeneratePayload */
        GeneratePayload: {
            /**
             * Goal
             * @default runner
             */
            goal: string;
            /**
             * Level
             * @default 2
             */
            level: number;
            /**
             * Minutes
             * @default 30
             */
            minutes: number;
            /** Previous */
            previous?: string[];
            /**
             * Seed
             * @default 0
             */
            seed: number;
            /** Zones */
            zones?: string[];
        };
        /** GeneratedStrengthAnswer */
        GeneratedStrengthAnswer: {
            /** Equipment */
            equipment: string[];
            /** Exercises */
            exercises: components["schemas"]["GuidedExercise"][];
            /** Goal */
            goal: string;
            /** Level */
            level: number;
            /** Minutes */
            minutes: number;
            /** Spared Joints */
            spared_joints: string[];
            /** Title */
            title: string;
            /** Warmup */
            warmup: components["schemas"]["GuidedExercise"][];
            /** Zones */
            zones: string[];
        };
        /** GoalInput */
        GoalInput: {
            /** Date */
            date?: string | null;
            /** Goal */
            goal: string;
        };
        /** GoalOption */
        GoalOption: {
            /** Available */
            available: boolean;
            /** Key */
            key: string;
            /** Label */
            label: string;
            /** Summary */
            summary: string;
            /** Weeks */
            weeks: number | null;
        };
        /** GoalResponse */
        GoalResponse: {
            chrono?: components["schemas"]["Chrono"] | null;
            /** Finished */
            finished: boolean;
            /** Goal */
            goal: string | null;
            /** Label */
            label: string | null;
            /** Next Goal */
            next_goal: string | null;
            /** Next Label */
            next_label: string | null;
            /** Options */
            options: components["schemas"]["GoalOption"][];
            /** Planning Warning */
            planning_warning?: string | null;
            primary_race: components["schemas"]["PrimaryRace"] | null;
            /** Started On */
            started_on: string | null;
            time_trial?: components["schemas"]["TimeTrial"] | null;
            /**
             * Time Trial Missing
             * @default false
             */
            time_trial_missing: boolean;
            /** Upcoming */
            upcoming: string | null;
            /** Upcoming Label */
            upcoming_label: string | null;
            /** Week */
            week: number | null;
            /** Weeks */
            weeks: number | null;
        };
        /**
         * GuidedExercise
         * @description Un exercice du mode guidé.
         */
        GuidedExercise: {
            /** Avoid */
            avoid: string | null;
            /** Breath */
            breath: string | null;
            /** How */
            how: string | null;
            /** Name */
            name: string;
            /** Reps */
            reps: string;
            /** Sets */
            sets: number;
        };
        /** GymAnswer */
        GymAnswer: {
            /** Sessions */
            sessions: components["schemas"]["GymSessionItem"][];
        };
        /** GymSessionItem */
        GymSessionItem: {
            /** Equipment */
            equipment: string;
            /** Exercises */
            exercises: components["schemas"]["GuidedExercise"][];
            /** Focus */
            focus: string;
            /** Key */
            key: string;
            /** Minutes */
            minutes: number;
            /** Name */
            name: string;
            /** Warmup */
            warmup: components["schemas"]["GuidedExercise"][];
        };
        /** HTTPValidationError */
        HTTPValidationError: {
            /** Detail */
            detail?: components["schemas"]["ValidationError"][];
        };
        /** HeartRateZone */
        HeartRateZone: {
            /** Max Bpm */
            max_bpm: number;
        };
        /** HeartRateZoneSchema */
        HeartRateZoneSchema: {
            /** Max Bpm */
            max_bpm: number;
        };
        /** HeartRateZones */
        HeartRateZones: {
            z1?: components["schemas"]["HeartRateZone"] | null;
            z2?: components["schemas"]["HeartRateZone"] | null;
            z3?: components["schemas"]["HeartRateZone"] | null;
            z4?: components["schemas"]["HeartRateZone"] | null;
            z5?: components["schemas"]["HeartRateZone"] | null;
        };
        /** HeartRateZonesSchema */
        HeartRateZonesSchema: {
            z1?: components["schemas"]["HeartRateZoneSchema"] | null;
            z2?: components["schemas"]["HeartRateZoneSchema"] | null;
            z3?: components["schemas"]["HeartRateZoneSchema"] | null;
            z4?: components["schemas"]["HeartRateZoneSchema"] | null;
            z5?: components["schemas"]["HeartRateZoneSchema"] | null;
        };
        /** HiitAnswer */
        HiitAnswer: {
            /** Sessions */
            sessions: components["schemas"]["HiitSessionItem"][];
        };
        /** HiitSessionItem */
        HiitSessionItem: {
            /** Exercises */
            exercises: components["schemas"]["GuidedExercise"][];
            /** Focus */
            focus: string;
            /** Format */
            format: string;
            /** Key */
            key: string;
            /** Minutes */
            minutes: number;
            /** Name */
            name: string;
            /** Rest Seconds */
            rest_seconds: number;
            /** Round Rest Seconds */
            round_rest_seconds: number;
            /** Rounds */
            rounds: number;
            /** Warmup */
            warmup: components["schemas"]["GuidedExercise"][];
            /** Work Seconds */
            work_seconds: number;
        };
        /** HomePlace */
        HomePlace: {
            /** Address */
            address: string;
            /** Latitude */
            latitude: number;
            /** Longitude */
            longitude: number;
        };
        /**
         * IntervalsConnectionResponse
         * @description Configuration Intervals.icu exposable au frontend.
         */
        IntervalsConnectionResponse: {
            /** Api Key Configured */
            api_key_configured: boolean;
            /** Athlete Id */
            athlete_id: string | null;
            /** Configured */
            configured: boolean;
            /** Enabled */
            enabled: boolean;
            /** Last Synced At */
            last_synced_at?: string | null;
            /**
             * Provider
             * @default intervals
             */
            provider: string;
            /**
             * Web Cookie Configured
             * @default false
             */
            web_cookie_configured: boolean;
            /** Web Cookie Hint */
            web_cookie_hint?: string | null;
        };
        /**
         * IntervalsConnectionTest
         * @description Credentials temporaires utilisés pour tester Intervals.icu.
         */
        IntervalsConnectionTest: {
            /** Api Key */
            api_key: string;
            /** Athlete Id */
            athlete_id: string;
            /** Web Cookie */
            web_cookie?: string | null;
        };
        /** IntervalsConnectionTestResponse */
        IntervalsConnectionTestResponse: {
            /** Athlete Id */
            athlete_id: string;
            /** Connected */
            connected: boolean;
            /**
             * Provider
             * @default intervals
             */
            provider: string;
        };
        /**
         * IntervalsConnectionUpdate
         * @description Données saisies pour configurer Intervals.icu.
         */
        IntervalsConnectionUpdate: {
            /** Api Key */
            api_key?: string | null;
            /** Athlete Id */
            athlete_id: string;
            /**
             * Enabled
             * @default true
             */
            enabled: boolean;
            /** Web Cookie */
            web_cookie?: string | null;
        };
        /** IntervalsSendResponse */
        IntervalsSendResponse: {
            /** Message */
            message: string;
            /** Status */
            status: string;
        };
        /**
         * IntervalsWebCookieTest
         * @description Cookie temporaire utilisé pour tester la synchronisation partenaire.
         */
        IntervalsWebCookieTest: {
            /** Web Cookie */
            web_cookie?: string | null;
        };
        /** InvitationAsk */
        InvitationAsk: {
            /** Email */
            email: string;
            /** First Name */
            first_name: string;
            /** Last Name */
            last_name: string;
            /** Message */
            message?: string | null;
            /** Website */
            website?: string | null;
        };
        /** InvitationCreate */
        InvitationCreate: {
            /** Email */
            email?: string | null;
            /**
             * First Name
             * @default
             */
            first_name: string;
            /**
             * Last Name
             * @default
             */
            last_name: string;
            /** Request Id */
            request_id?: string | null;
        };
        /** InvitationCreated */
        InvitationCreated: {
            invitation: components["schemas"]["InvitationRow"];
            /** Link */
            link: string;
            /** Mail Error */
            mail_error: string | null;
            /** Mail Sent */
            mail_sent: boolean;
        };
        /** InvitationPreview */
        InvitationPreview: {
            /** Email */
            email: string;
            /**
             * Expires At
             * Format: date-time
             */
            expires_at: string;
            /** First Name */
            first_name: string;
            /** Last Name */
            last_name: string;
        };
        /** InvitationRow */
        InvitationRow: {
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Email */
            email: string;
            /**
             * Expires At
             * Format: date-time
             */
            expires_at: string;
            /** First Name */
            first_name: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Last Name */
            last_name: string;
            /** State */
            state: string;
            /** Used At */
            used_at: string | null;
        };
        /** JobResponse */
        JobResponse: {
            /**
             * Has File
             * @default false
             */
            has_file: boolean;
            /** Id */
            id: string;
            /** Kind */
            kind: string;
            /** Message */
            message?: string | null;
            /**
             * Result
             * @default {}
             */
            result: {
                [key: string]: unknown;
            };
            /** Status */
            status: string;
        };
        /** LapAnswer */
        LapAnswer: {
            /** Average Cadence */
            average_cadence: number | null;
            /** Average Heart Rate */
            average_heart_rate: number | null;
            /** Average Speed Mps */
            average_speed_mps: number | null;
            /** Distance M */
            distance_m: number | null;
            /** Elapsed Time Seconds */
            elapsed_time_seconds: number | null;
            /** Elevation Gain M */
            elevation_gain_m: number | null;
            /** Label */
            label: string | null;
            /** Max Heart Rate */
            max_heart_rate: number | null;
            /** Moving Time Seconds */
            moving_time_seconds: number | null;
            /** Type */
            type: string | null;
        };
        /**
         * LegResponse
         * @description Sans chemin possible, ``points`` est vide et ``problem`` dit pourquoi.
         */
        LegResponse: {
            /** Points */
            points: [
                number,
                number,
                number | null
            ][];
            /** Problem */
            problem?: string | null;
        };
        /** LegalSettingsRequest */
        LegalSettingsRequest: {
            /** Contact Email */
            contact_email: string;
            /** Controller Name */
            controller_name: string;
        };
        /** LevelSuggestionApplyRequest */
        LevelSuggestionApplyRequest: {
            /**
             * Kind
             * @enum {string}
             */
            kind: "level" | "tolerance";
            /** Proposed */
            proposed: string;
        };
        /**
         * LevelSuggestionResponse
         * @description Niveau ou tolérance à la fatigue proposé d'après les semaines réellement faites.
         */
        LevelSuggestionResponse: {
            /** Current */
            current: string;
            /** Current Label */
            current_label: string;
            /** Effects */
            effects: string[];
            /**
             * Kind
             * @enum {string}
             */
            kind: "level" | "tolerance";
            /** Proposed */
            proposed: string;
            /** Proposed Label */
            proposed_label: string;
            /** Raised */
            raised: boolean;
            /** Reason */
            reason: string;
        };
        /** LibraryExerciseItem */
        LibraryExerciseItem: {
            /** Avoid */
            avoid: string;
            /** How */
            how: string;
            /** Label */
            label: string;
            /** Name */
            name: string;
        };
        /** LibraryFamilyItem */
        LibraryFamilyItem: {
            /** Description */
            description: string;
            /** Key */
            key: string;
            /** Sessions */
            sessions: components["schemas"]["LibrarySessionItem"][];
            /** Title */
            title: string;
        };
        /** LibrarySessionItem */
        LibrarySessionItem: {
            /** Cooldown */
            cooldown: string[];
            /** Effort */
            effort: string | null;
            /** Example */
            example: string;
            /** Exercises */
            exercises: components["schemas"]["LibraryExerciseItem"][];
            /** Field Test */
            field_test: string | null;
            /** Name */
            name: string;
            /** Phases */
            phases: string[];
            /** Preferable */
            preferable: boolean;
            /** Start Note */
            start_note: string | null;
            /** Warmup */
            warmup: string[];
        };
        /** LinkedRaceAnswer */
        LinkedRaceAnswer: {
            /** Date */
            date: string;
            /** Id */
            id: string;
            /** Name */
            name: string;
            /** Status */
            status: string;
        };
        /** LinkedSessionAnswer */
        LinkedSessionAnswer: {
            /** Date */
            date: string;
            /** Id */
            id: string;
            /** Status */
            status: string;
            /** Title */
            title: string;
            /** Type */
            type: string;
        };
        /**
         * LoadMonitoringResponse
         * @description Charge aiguë / chronique (ACWR) et monotonie des 7 derniers jours.
         */
        LoadMonitoringResponse: {
            /** Acwr */
            acwr: number | null;
            /** Acwr Level */
            acwr_level: string;
            /** Atl */
            atl: number | null;
            /** Ctl */
            ctl: number | null;
            /** Message */
            message: string;
            /** Monotony */
            monotony: number | null;
            /** Monotony High */
            monotony_high: boolean;
            /** Strain */
            strain: number | null;
        };
        /** LoginFinishPayload */
        LoginFinishPayload: {
            /** Code */
            code: string;
            /** Model */
            model?: ("opus" | "sonnet" | "haiku") | null;
        };
        /** LoginRequest */
        LoginRequest: {
            /** Pin */
            pin: string;
            /** Username */
            username: string;
        };
        /** MailSettingsRequest */
        MailSettingsRequest: {
            /** From Email */
            from_email: string;
            /**
             * From Name
             * @default OpenCoach
             */
            from_name: string;
            /** Host */
            host: string;
            /**
             * Password
             * @default
             */
            password: string;
            /** Port */
            port: number;
            /**
             * Security
             * @enum {string}
             */
            security: "starttls" | "ssl" | "none";
            /**
             * Username
             * @default
             */
            username: string;
        };
        /** MailSettingsResponse */
        MailSettingsResponse: {
            /** Admin Email */
            admin_email: string;
            /**
             * From Email
             * @default
             */
            from_email: string;
            /**
             * From Name
             * @default OpenCoach
             */
            from_name: string;
            /**
             * Host
             * @default
             */
            host: string;
            /**
             * Password Set
             * @default false
             */
            password_set: boolean;
            /**
             * Port
             * @default 587
             */
            port: number;
            /**
             * Security
             * @default starttls
             * @enum {string}
             */
            security: "starttls" | "ssl" | "none";
            /** Source */
            source: ("database" | "environment") | null;
            /**
             * Username
             * @default
             */
            username: string;
        };
        /** MailTestRequest */
        MailTestRequest: {
            /** Recipient */
            recipient: string;
        };
        /** MapPreferences */
        MapPreferences: {
            /**
             * Heatmap
             * @default false
             */
            heatmap: boolean;
            /**
             * Layer
             * @default trail
             * @enum {string}
             */
            layer: "trail" | "relief" | "ign" | "photo" | "osm";
            /**
             * Marked Trails
             * @default false
             */
            marked_trails: boolean;
            /**
             * Osm Traces
             * @default false
             */
            osm_traces: boolean;
        };
        /** MealAnswer */
        MealAnswer: {
            /** Foods */
            foods: string[];
            /** Last Meal */
            last_meal: boolean;
            /** Swap */
            swap: string | null;
            /** Time */
            time: string;
            /** Tip */
            tip: string | null;
            /** Title */
            title: string;
        };
        /** MealDayAnswer */
        MealDayAnswer: {
            /** Advice */
            advice: string;
            /** Date */
            date: string;
            /** Label */
            label: string;
            /** Meals */
            meals: components["schemas"]["MealAnswer"][];
        };
        /** MemoryPayload */
        MemoryPayload: {
            /** Text */
            text: string;
        };
        /** MemoryResponse */
        MemoryResponse: {
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Text */
            text: string;
        };
        /** MergeInput */
        MergeInput: {
            /**
             * Duplicate Id
             * Format: uuid
             */
            duplicate_id: string;
        };
        /** MessageResponse */
        MessageResponse: {
            /** Content */
            content: string;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /**
             * Error
             * @default false
             */
            error: boolean;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Proposals */
            proposals?: {
                [key: string]: unknown;
            }[];
            /** Role */
            role: string;
        };
        /** MetricBaselineResponse */
        MetricBaselineResponse: {
            /** Median */
            median: number | null;
            /** Reliable */
            reliable: boolean;
            /** Sample Count */
            sample_count: number;
        };
        /** MetricComparisonResponse */
        MetricComparisonResponse: {
            /** Absolute Delta */
            absolute_delta: number | null;
            /** Baseline */
            baseline: number | null;
            /** Current */
            current: number | null;
            /** Percent Delta */
            percent_delta: number | null;
            /** Reliable */
            reliable: boolean;
        };
        /** MobilityAnswer */
        MobilityAnswer: {
            /** Change Seconds */
            change_seconds: number;
            /** Done */
            done: components["schemas"]["MobilityDoneItem"][];
            /** Routines */
            routines: components["schemas"]["MobilityRoutineItem"][];
            /** Suggestions */
            suggestions: components["schemas"]["MobilitySuggestionItem"][];
        };
        /** MobilityDoneItem */
        MobilityDoneItem: {
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Routine */
            routine: string;
        };
        /** MobilityDonePayload */
        MobilityDonePayload: {
            /** Routine */
            routine: string;
        };
        /** MobilityRoutineItem */
        MobilityRoutineItem: {
            /** Exercises */
            exercises: components["schemas"]["GuidedExercise"][];
            /** Focus */
            focus: string;
            /** Key */
            key: string;
            /** Minutes */
            minutes: number;
            /** Name */
            name: string;
        };
        /** MobilitySuggestionItem */
        MobilitySuggestionItem: {
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Reason */
            reason: string;
            /** Routine */
            routine: string;
        };
        /** MonitoringRequest */
        MonitoringRequest: {
            /** Backup Url */
            backup_url?: string | null;
            /** Heartbeat Url */
            heartbeat_url?: string | null;
        };
        /** MonitoringResponse */
        MonitoringResponse: {
            backup: components["schemas"]["PulseState"];
            heartbeat: components["schemas"]["PulseState"];
        };
        /** MyStrengthAnswer */
        MyStrengthAnswer: {
            /** History */
            history: components["schemas"]["StrengthLogItem"][];
            /** Sessions */
            sessions: components["schemas"]["SavedStrengthAnswer"][];
        };
        /** NavigationAnswer */
        NavigationAnswer: {
            next: components["schemas"]["NeighbourAnswer"] | null;
            previous: components["schemas"]["NeighbourAnswer"] | null;
        };
        /** NeighbourAnswer */
        NeighbourAnswer: {
            /** Name */
            name: string;
            /** Provider */
            provider: string;
            /** Provider Activity Id */
            provider_activity_id: string;
        };
        /** NewItem */
        NewItem: {
            /** Band Level */
            band_level?: ("light" | "medium" | "strong" | "extra") | null;
            /** Brand */
            brand?: string | null;
            /** Carbohydrates G */
            carbohydrates_g?: number | null;
            /** Category */
            category?: string | null;
            /** Load Kg */
            load_kg?: number | null;
            /** Name */
            name: string;
        };
        /** NextWeekSessionResponse */
        NextWeekSessionResponse: {
            /**
             * Day
             * Format: date
             */
            day: string;
            /** Text */
            text: string;
            /** Weekday */
            weekday: string;
        };
        /** NotificationItem */
        NotificationItem: {
            /** Body */
            body: string;
            /** Category */
            category: string;
            /** Created At */
            created_at: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Read At */
            read_at: string | null;
            /** Severity */
            severity: string;
            /** Title */
            title: string;
            /** Url */
            url: string | null;
        };
        /** NotificationListResponse */
        NotificationListResponse: {
            /** Items */
            items: components["schemas"]["NotificationItem"][];
            /** Limit */
            limit: number;
            /** Offset */
            offset: number;
            /** Total */
            total: number;
            /** Unread Count */
            unread_count: number;
        };
        /** OptionalStrengthAnswer */
        OptionalStrengthAnswer: {
            suggestion: components["schemas"]["OptionalStrengthItem"] | null;
        };
        /** OptionalStrengthItem */
        OptionalStrengthItem: {
            /** Date */
            date: string;
            /** Minutes */
            minutes: number;
            /** Reason */
            reason: string;
            /** Title */
            title: string;
            /** Zones */
            zones: string[];
        };
        /** OverviewAccount */
        OverviewAccount: {
            /** Active */
            active: boolean;
            /**
             * Created On
             * Format: date
             */
            created_on: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Is Admin */
            is_admin: boolean;
            /** Is Self */
            is_self: boolean;
            /** Last Seen On */
            last_seen_on: string | null;
            /** Name */
            name: string;
            /** Watch */
            watch: string;
        };
        /** OverviewResponse */
        OverviewResponse: {
            /** Accounts */
            accounts: components["schemas"]["OverviewAccount"][];
            /** Invitation Requests */
            invitation_requests: number;
            /** Journal Open */
            journal_open: number;
            /** Messages Unread */
            messages_unread: number;
        };
        /** PaceChangeResponse */
        PaceChangeResponse: {
            /** Current */
            current: number;
            /** Label */
            label: string;
            /** Proposed */
            proposed: number;
        };
        /** PaceSuggestionApplyRequest */
        PaceSuggestionApplyRequest: {
            /** Vma Kmh */
            vma_kmh: number;
        };
        /**
         * PaceSuggestionResponse
         * @description VMA proposée d'après l'allure au seuil de la montre (allures en s/km).
         */
        PaceSuggestionResponse: {
            /** Current Vma Kmh */
            current_vma_kmh: number;
            /** Faster */
            faster: boolean;
            /** Paces */
            paces: components["schemas"]["PaceChangeResponse"][];
            /** Proposed Vma Kmh */
            proposed_vma_kmh: number;
            /** Reason */
            reason: string;
        };
        /** PageConversation */
        PageConversation: {
            /** Id */
            id: string | null;
        };
        /** PagePayload */
        PagePayload: {
            /** Id */
            id?: string | null;
            /**
             * Kind
             * @enum {string}
             */
            kind: "session" | "activity" | "race" | "page";
            /** Path */
            path?: string | null;
            /** Provider */
            provider?: string | null;
        };
        /**
         * PainArea
         * @description Zone anatomique déclarée par l'athlète.
         * @enum {string}
         */
        PainArea: "head" | "neck" | "shoulder" | "back" | "lower_back" | "hip" | "groin" | "thigh" | "knee" | "calf" | "shin" | "ankle" | "achilles" | "foot" | "other";
        /**
         * PainLocationPayload
         * @description Localisation d'une douleur déclarée.
         */
        PainLocationPayload: {
            area: components["schemas"]["PainArea"];
            /** @default not_applicable */
            side: components["schemas"]["BodySide"];
        };
        /**
         * PainLocationResponse
         * @description Localisation exposée par l'API.
         */
        PainLocationResponse: {
            area: components["schemas"]["PainArea"];
            side: components["schemas"]["BodySide"];
        };
        /** PassageEffortAnswer */
        PassageEffortAnswer: {
            /** Activity Id */
            activity_id: string;
            /** Current */
            current: boolean;
            /** Date */
            date: string;
            /** Duration Seconds */
            duration_seconds: number;
            /** Name */
            name: string;
            /** Provider */
            provider: string;
            /** Provider Activity Id */
            provider_activity_id: string;
        };
        /** PassageRankingAnswer */
        PassageRankingAnswer: {
            /** Count */
            count: number;
            /** Efforts */
            efforts: components["schemas"]["PassageEffortAnswer"][];
            /** Rank */
            rank: number;
        };
        /** PendingSessionResponse */
        PendingSessionResponse: {
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Duration Minutes */
            duration_minutes: number;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
            /** Type */
            type: string;
        };
        /** PlaceResponse */
        PlaceResponse: {
            /** Label */
            label: string;
            /** Latitude */
            latitude: number;
            /** Longitude */
            longitude: number;
        };
        /** PlannedExercise */
        PlannedExercise: {
            /** Name */
            name: string;
            /** Reps */
            reps: string;
            /** Sets */
            sets: number;
        };
        /**
         * PlannedSessionResponse
         * @description Séance encore à faire aujourd'hui.
         */
        PlannedSessionResponse: {
            /** Duration Minutes */
            duration_minutes: number;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
        };
        /** PowerEffortAnswer */
        PowerEffortAnswer: {
            /** Duration Seconds */
            duration_seconds: number;
            /** Label */
            label: string;
            /** Watts */
            watts: number;
        };
        /** PpsInput */
        PpsInput: {
            /**
             * Issued On
             * Format: date
             */
            issued_on: string;
            /** Number */
            number?: string | null;
            /**
             * Renewal
             * @default false
             */
            renewal: boolean;
        };
        /** PpsRace */
        PpsRace: {
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Id */
            id: string;
            /** Name */
            name: string;
        };
        /** PpsResponse */
        PpsResponse: {
            certificate?: components["schemas"]["CertificateInfo"] | null;
            /** Days Left */
            days_left: number;
            /**
             * Expires On
             * Format: date
             */
            expires_on: string;
            /**
             * Issued On
             * Format: date
             */
            issued_on: string;
            /** Number */
            number: string | null;
            /**
             * Renew Url
             * @default https://pps.athle.fr/
             */
            renew_url: string;
            /** Status */
            status: string;
            /** Uncovered Races */
            uncovered_races: components["schemas"]["PpsRace"][];
        };
        /**
         * PreviewAnswer
         * @description Vignette : tracé GPS ou profil cardiaque.
         */
        PreviewAnswer: {
            /** Heart Rate */
            heart_rate: number[] | null;
            /** Track */
            track: [
                number,
                number
            ][] | null;
        };
        /** PreviousEditionAnswer */
        PreviousEditionAnswer: {
            /** Lines */
            lines: string[];
            previous: components["schemas"]["EditionAnswer"] | null;
        };
        /** PrimaryRace */
        PrimaryRace: {
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Id */
            id: string;
            /** Name */
            name: string;
            /**
             * Time Trial
             * @default false
             */
            time_trial: boolean;
        };
        /** ProblemItem */
        ProblemItem: {
            /** Detail */
            detail: string | null;
            /**
             * First Seen At
             * Format: date-time
             */
            first_seen_at: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Last Seen At
             * Format: date-time
             */
            last_seen_at: string;
            /** Level */
            level: string;
            /** Location */
            location: string | null;
            /** Occurrences */
            occurrences: number;
            /** Resolved */
            resolved: boolean;
            /** Source */
            source: string;
            /** Title */
            title: string;
            /** Version */
            version: string | null;
        };
        /** ProblemList */
        ProblemList: {
            /** Open Count */
            open_count: number;
            /** Problems */
            problems: components["schemas"]["ProblemItem"][];
            /** Resolved Count */
            resolved_count: number;
        };
        /** ProductInput */
        ProductInput: {
            /**
             * Active
             * @default true
             */
            active: boolean;
            /** Barcode */
            barcode?: string | null;
            /** Brand */
            brand?: string | null;
            /** Caffeine Mg */
            caffeine_mg?: number | null;
            /** Carbohydrates G */
            carbohydrates_g: number;
            /** Kind */
            kind: string;
            /** Name */
            name: string;
            /** Pack Servings */
            pack_servings?: number | null;
            /** Pack Weight G */
            pack_weight_g?: number | null;
            /** Serving Volume Ml */
            serving_volume_ml?: number | null;
            /** Serving Weight G */
            serving_weight_g?: number | null;
            /** Sodium Mg */
            sodium_mg?: number | null;
        };
        /** ProductResponse */
        ProductResponse: {
            /** Active */
            active: boolean;
            /** Barcode */
            barcode: string | null;
            /** Brand */
            brand: string | null;
            /** Caffeine Mg */
            caffeine_mg: number | null;
            /** Carbohydrates G */
            carbohydrates_g: number;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Kind */
            kind: string;
            /** Kind Label */
            kind_label: string;
            /** Name */
            name: string;
            /** Pack Servings */
            pack_servings: number | null;
            /** Pack Weight G */
            pack_weight_g: number | null;
            /** Serving Volume Ml */
            serving_volume_ml: number | null;
            /** Serving Weight G */
            serving_weight_g: number | null;
            /** Servings Per Pack */
            servings_per_pack: number | null;
            /** Sodium Mg */
            sodium_mg: number | null;
            /** Stock */
            stock: number | null;
        };
        /** ProgrammeResponse */
        ProgrammeResponse: {
            /**
             * Missing Settings
             * @default []
             */
            missing_settings: string[];
            /**
             * Status
             * @enum {string}
             */
            status: "ready" | "missing" | "incomplete_profile" | "paused";
            /** Week Start */
            week_start?: string | null;
        };
        /** ProposalStatePayload */
        ProposalStatePayload: {
            /**
             * State
             * @enum {string}
             */
            state: "applied" | "declined";
        };
        /** PulseState */
        PulseState: {
            /** Error */
            error: string | null;
            /** Last At */
            last_at: string | null;
            /** Url */
            url: string | null;
        };
        /** PurchaseProofResponse */
        PurchaseProofResponse: {
            /** Content Type */
            content_type: string;
            /** Deleted */
            deleted: boolean;
            /** File Name */
            file_name: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Kind */
            kind: string;
            /** Label */
            label: string;
            /** Purchased On */
            purchased_on: string | null;
            /** Ref Id */
            ref_id: string;
            /** Size Bytes */
            size_bytes: number;
            /**
             * Uploaded At
             * Format: date-time
             */
            uploaded_at: string;
        };
        /** PushEndpointInput */
        PushEndpointInput: {
            /** Endpoint */
            endpoint: string;
        };
        /** PushKeys */
        PushKeys: {
            /** Auth */
            auth: string;
            /** P256Dh */
            p256dh: string;
        };
        /** PushPreferencesInput */
        PushPreferencesInput: {
            /** Backup Errors */
            backup_errors: boolean;
            /** Endpoint */
            endpoint: string;
            /** Sync Errors */
            sync_errors: boolean;
            /** System Enabled */
            system_enabled: boolean;
            /** Training Reminder */
            training_reminder: boolean;
        };
        /** PushSubscriptionDelete */
        PushSubscriptionDelete: {
            /** Endpoint */
            endpoint: string;
        };
        /** PushSubscriptionInput */
        PushSubscriptionInput: {
            /** Endpoint */
            endpoint: string;
            keys: components["schemas"]["PushKeys"];
        };
        /** RaceAcclimatizationAnswer */
        RaceAcclimatizationAnswer: {
            /** Items */
            items: components["schemas"]["AcclimatizationAnswer"][];
        };
        /** RaceActivityCandidateResponse */
        RaceActivityCandidateResponse: {
            /** Distance M */
            distance_m: number | null;
            /** Elevation Gain M */
            elevation_gain_m: number | null;
            /** Feel */
            feel: number | null;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Moving Time Seconds */
            moving_time_seconds: number | null;
            /** Name */
            name: string;
            /** Provider */
            provider: string;
            /** Provider Activity Id */
            provider_activity_id: string;
            /** Sport Type */
            sport_type: string;
            /** Start At Local */
            start_at_local: string | null;
            /** Training Load */
            training_load: number | null;
        };
        /** RaceActualResultResponse */
        RaceActualResultResponse: {
            /** Activity Id */
            activity_id: string | null;
            /** Distance Km */
            distance_km: number | null;
            /** Duration Minutes */
            duration_minutes: number | null;
            /** Elevation Gain M */
            elevation_gain_m: number | null;
            /** Source */
            source: string;
            /** Training Load */
            training_load: number | null;
        };
        /** RaceClimateAnswer */
        RaceClimateAnswer: {
            /** Coldest C */
            coldest_c: number;
            /** Hottest C */
            hottest_c: number;
            /** Period */
            period: string;
            /** Rain Day Share */
            rain_day_share: number | null;
            /** Temperature Max C */
            temperature_max_c: number;
            /** Temperature Min C */
            temperature_min_c: number;
            /** Wind Max Kmh */
            wind_max_kmh: number | null;
            /** Years */
            years: number;
        };
        /** RaceCourseResponse */
        RaceCourseResponse: {
            /** Distance Km */
            distance_km: number;
            /** Elevation Gain M */
            elevation_gain_m: number | null;
            /** Elevation Loss M */
            elevation_loss_m: number | null;
            /** File Name */
            file_name: string;
            /** Heat Fluids Per Hour Ml */
            heat_fluids_per_hour_ml?: number | null;
            /** Heat Temperature Max C */
            heat_temperature_max_c?: number | null;
            /** Pace Activity Count */
            pace_activity_count?: number | null;
            /** Profile */
            profile: (number | null)[][];
            /**
             * Race Id
             * Format: uuid
             */
            race_id: string;
            /** Sections */
            sections: components["schemas"]["RaceCourseSectionResponse"][];
            /** Slowdown Outing Count */
            slowdown_outing_count?: number | null;
            /** Slowdown Percent */
            slowdown_percent?: number | null;
            /** Time Basis */
            time_basis: string | null;
            /** Total Minutes */
            total_minutes: number | null;
            /** Track */
            track: number[][];
            /** Waypoints */
            waypoints: components["schemas"]["RaceCourseWaypointResponse"][];
        };
        /** RaceCourseSectionResponse */
        RaceCourseSectionResponse: {
            /** Advice */
            advice: string;
            /** Arrival Minutes */
            arrival_minutes: number | null;
            /** Average Grade Percent */
            average_grade_percent: number | null;
            /** Distance Km */
            distance_km: number;
            /** Elevation Gain M */
            elevation_gain_m: number;
            /** Elevation Loss M */
            elevation_loss_m: number;
            /** End Elevation M */
            end_elevation_m: number | null;
            /** End Km */
            end_km: number;
            /** Index */
            index: number;
            /** Kind */
            kind: string;
            /** Minutes */
            minutes: number | null;
            /** Start Elevation M */
            start_elevation_m: number | null;
            /** Start Km */
            start_km: number;
        };
        /** RaceCourseWaypointResponse */
        RaceCourseWaypointResponse: {
            /** Advice */
            advice: string | null;
            /** Arrival Minutes */
            arrival_minutes: number | null;
            /** Distance Km */
            distance_km: number;
            /** Kind */
            kind: string;
            /** Latitude */
            latitude: number;
            /** Longitude */
            longitude: number;
            /** Name */
            name: string;
        };
        /** RaceCreate */
        RaceCreate: {
            /** Activity Id */
            activity_id?: string | null;
            /** Actual Distance Km */
            actual_distance_km?: number | null;
            /** Actual Elevation Gain M */
            actual_elevation_gain_m?: number | null;
            /** Actual Time Minutes */
            actual_time_minutes?: number | null;
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Distance Km */
            distance_km: number;
            /** Elevation Gain M */
            elevation_gain_m?: number | null;
            /**
             * Location
             * @default
             */
            location: string;
            /** Name */
            name: string;
            /**
             * Notes
             * @default
             */
            notes: string;
            /**
             * Priority
             * @default training
             */
            priority: string;
            /** Race Role */
            race_role?: string | null;
            /** Race Type */
            race_type: string;
            /** Ranking */
            ranking?: number | null;
            /** Start Time */
            start_time?: string | null;
            /**
             * Status
             * @default planned
             */
            status: string;
            /** Target Time Minutes */
            target_time_minutes?: number | null;
        };
        /** RaceDebriefAidStopResponse */
        RaceDebriefAidStopResponse: {
            /** Km */
            km: number;
            /** Minutes */
            minutes: number;
            /** Name */
            name: string;
        };
        /** RaceDebriefNextRaceResponse */
        RaceDebriefNextRaceResponse: {
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Estimated Time Max Minutes */
            estimated_time_max_minutes: number | null;
            /** Estimated Time Min Minutes */
            estimated_time_min_minutes: number | null;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
            /** Target Time Minutes */
            target_time_minutes: number | null;
            /** Verdict */
            verdict: string | null;
        };
        /** RaceDebriefPacingResponse */
        RaceDebriefPacingResponse: {
            /** First Half Minutes */
            first_half_minutes: number;
            /** Planned Split Ratio */
            planned_split_ratio: number | null;
            /** Second Half Minutes */
            second_half_minutes: number;
            /** Split Ratio */
            split_ratio: number;
        };
        /** RaceDebriefRecoveryResponse */
        RaceDebriefRecoveryResponse: {
            /** Easy Days */
            easy_days: number;
            /**
             * Intensity From
             * Format: date
             */
            intensity_from: string;
            /** Items */
            items: string[];
        };
        /** RaceDebriefResponse */
        RaceDebriefResponse: {
            /**
             * Activity Notes
             * @default []
             */
            activity_notes: string[];
            /**
             * Aid Stops
             * @default []
             */
            aid_stops: components["schemas"]["RaceDebriefAidStopResponse"][];
            /** Delta Target Minutes */
            delta_target_minutes: number | null;
            /** Distance Km */
            distance_km?: number | null;
            /** Estimated Time Max Minutes */
            estimated_time_max_minutes: number | null;
            /** Estimated Time Min Minutes */
            estimated_time_min_minutes: number | null;
            /** Headline */
            headline: string;
            /** Highlights */
            highlights: string[];
            next_race: components["schemas"]["RaceDebriefNextRaceResponse"] | null;
            pacing: components["schemas"]["RaceDebriefPacingResponse"] | null;
            /**
             * Race Id
             * Format: uuid
             */
            race_id: string;
            /** Race Minutes */
            race_minutes: number | null;
            recovery: components["schemas"]["RaceDebriefRecoveryResponse"] | null;
            /** Sections */
            sections: components["schemas"]["RaceDebriefSectionResponse"][];
            /**
             * Status
             * @default completed
             */
            status: string;
            /** Stop Minutes */
            stop_minutes: number | null;
            /** Target Minutes */
            target_minutes: number | null;
            /**
             * Terrain
             * @default []
             */
            terrain: components["schemas"]["RaceDebriefTerrainResponse"][];
            /** Verdict */
            verdict: string | null;
        };
        /** RaceDebriefSectionResponse */
        RaceDebriefSectionResponse: {
            /** Actual Minutes */
            actual_minutes: number;
            /** Delta Minutes */
            delta_minutes: number;
            /** End Km */
            end_km: number;
            /** Index */
            index: number;
            /** Kind */
            kind: string;
            /** Planned Minutes */
            planned_minutes: number;
            /** Start Km */
            start_km: number;
        };
        /** RaceDebriefTerrainResponse */
        RaceDebriefTerrainResponse: {
            /** Actual Minutes */
            actual_minutes: number;
            /** Delta Minutes */
            delta_minutes: number;
            /** Kind */
            kind: string;
            /** Planned Minutes */
            planned_minutes: number;
        };
        /** RaceForecastAnswer */
        RaceForecastAnswer: {
            /** Apparent Temperature C */
            apparent_temperature_c: number | null;
            /** End Time */
            end_time: string;
            /** Humidity Percent */
            humidity_percent: number | null;
            /** Precipitation Mm */
            precipitation_mm: number | null;
            /** Precipitation Probability */
            precipitation_probability: number | null;
            /** Start Time */
            start_time: string;
            /** Temperature C */
            temperature_c: number | null;
            /** Temperature Max C */
            temperature_max_c: number | null;
            /** Temperature Min C */
            temperature_min_c: number | null;
            /** Weather Code */
            weather_code: number | null;
            /** Wind Direction Deg */
            wind_direction_deg: number | null;
            /** Wind Speed Kmh */
            wind_speed_kmh: number | null;
        };
        /** RaceFuelProductResponse */
        RaceFuelProductResponse: {
            /** Count */
            count: number;
            /** Kind */
            kind: string;
            /** Name */
            name: string;
            /** Product Id */
            product_id?: string | null;
        };
        /**
         * RaceFuelResponse
         * @description Ravitaillement : tuile de la page d'une course, frise de la page Nutrition.
         */
        RaceFuelResponse: {
            /** Carbs Max Per Hour */
            carbs_max_per_hour: number;
            /** Carbs Min Per Hour */
            carbs_min_per_hour: number;
            /** Carbs Target */
            carbs_target?: number | null;
            /**
             * Drink Minutes
             * @default []
             */
            drink_minutes: number[];
            /** Fluids Per Hour Ml */
            fluids_per_hour_ml?: number | null;
            /** Minutes */
            minutes?: number | null;
            /**
             * Quantities
             * @default []
             */
            quantities: components["schemas"]["RaceFuelProductResponse"][];
            /**
             * Schedule
             * @default []
             */
            schedule: components["schemas"]["RaceIntakeResponse"][];
            /** Sodium Per Hour */
            sodium_per_hour?: number | null;
            /** Sodium Target */
            sodium_target?: number | null;
            /** Spare Kind */
            spare_kind?: string | null;
        };
        /** RaceGearAnswer */
        RaceGearAnswer: {
            /** Duration Minutes */
            duration_minutes: number;
            /** Items */
            items: components["schemas"]["RaceGearItemAnswer"][];
            /** Weather Used */
            weather_used: boolean;
        };
        /** RaceGearItemAnswer */
        RaceGearItemAnswer: {
            /** Category */
            category: string;
            /** Label */
            label: string;
            /** Level */
            level: string;
            /** Often Mandatory */
            often_mandatory: boolean;
            /** Owned */
            owned: string[];
            /** Reason */
            reason: string;
        };
        /** RaceIntakeResponse */
        RaceIntakeResponse: {
            /**
             * Caffeine
             * @default false
             */
            caffeine: boolean;
            /** Kind */
            kind: string;
            /** Minute */
            minute: number;
            /** Name */
            name: string;
        };
        /** RaceMealsAnswer */
        RaceMealsAnswer: {
            /** Days */
            days: components["schemas"]["MealDayAnswer"][];
            /** Days Until */
            days_until: number;
            /** Notes */
            notes: string[];
            /** Start Assumed */
            start_assumed: boolean;
            /** Summary */
            summary: string;
            /** Weight Assumed */
            weight_assumed: boolean;
        };
        /**
         * RacePlanEffortResponse
         * @description Sortie sur laquelle repose le temps estimé.
         */
        RacePlanEffortResponse: {
            /**
             * Day
             * Format: date
             */
            day: string;
            /** Distance Km */
            distance_km: number;
            /** Elevation Gain M */
            elevation_gain_m: number;
            /** Moving Minutes */
            moving_minutes: number;
            /** Name */
            name: string;
            /** Provider */
            provider: string;
            /** Provider Activity Id */
            provider_activity_id: string;
        };
        /** RacePlanResponse */
        RacePlanResponse: {
            /** Days Until */
            days_until: number;
            /** Estimated Time Max Minutes */
            estimated_time_max_minutes?: number | null;
            /** Estimated Time Min Minutes */
            estimated_time_min_minutes?: number | null;
            /** First Hour Max Bpm */
            first_hour_max_bpm?: number | null;
            fuel?: components["schemas"]["RaceFuelResponse"] | null;
            /** Km Effort */
            km_effort?: number | null;
            /**
             * Race Id
             * Format: uuid
             */
            race_id: string;
            /** Recommended Time Minutes */
            recommended_time_minutes?: number | null;
            /**
             * Reference Efforts
             * @default []
             */
            reference_efforts: components["schemas"]["RacePlanEffortResponse"][];
            /** Required Vma Percent */
            required_vma_percent?: number | null;
            /** Sections */
            sections: components["schemas"]["RacePlanSectionResponse"][];
            /** Summary */
            summary: string;
            /** Verdict */
            verdict?: string | null;
        };
        /** RacePlanSectionResponse */
        RacePlanSectionResponse: {
            /** Items */
            items: string[];
            /** Title */
            title: string;
        };
        /** RaceResponse */
        RaceResponse: {
            /** Activity Id */
            activity_id: string | null;
            /** Actual Distance Km */
            actual_distance_km: number | null;
            /** Actual Elevation Gain M */
            actual_elevation_gain_m: number | null;
            actual_result: components["schemas"]["RaceActualResultResponse"];
            /** Actual Time Minutes */
            actual_time_minutes: number | null;
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Distance Km */
            distance_km: number;
            /** Elevation Gain M */
            elevation_gain_m: number | null;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Location */
            location: string;
            /** Name */
            name: string;
            /** Notes */
            notes: string;
            /** Planning Warning */
            planning_warning?: string | null;
            /** Priority */
            priority: string;
            /** Race Role */
            race_role?: string | null;
            /** Race Type */
            race_type: string;
            /** Ranking */
            ranking: number | null;
            /** Start Time */
            start_time?: string | null;
            /** Status */
            status: string;
            /** Target Time Minutes */
            target_time_minutes: number | null;
        };
        /** RaceSleepAnswer */
        RaceSleepAnswer: {
            /** Nights */
            nights: components["schemas"]["SleepNightAnswer"][];
            /** Usual Measured */
            usual_measured: boolean;
            /** Usual Minutes */
            usual_minutes: number;
            /** Wake At */
            wake_at: string;
        };
        /** RaceUpdate */
        RaceUpdate: {
            /** Activity Id */
            activity_id?: string | null;
            /** Actual Distance Km */
            actual_distance_km?: number | null;
            /** Actual Elevation Gain M */
            actual_elevation_gain_m?: number | null;
            /** Actual Time Minutes */
            actual_time_minutes?: number | null;
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Distance Km */
            distance_km: number;
            /** Elevation Gain M */
            elevation_gain_m?: number | null;
            /**
             * Location
             * @default
             */
            location: string;
            /** Name */
            name: string;
            /**
             * Notes
             * @default
             */
            notes: string;
            /**
             * Priority
             * @default training
             */
            priority: string;
            /** Race Role */
            race_role?: string | null;
            /** Race Type */
            race_type: string;
            /** Ranking */
            ranking?: number | null;
            /** Start Time */
            start_time?: string | null;
            /**
             * Status
             * @default planned
             */
            status: string;
            /** Target Time Minutes */
            target_time_minutes?: number | null;
        };
        /** RaceWeatherAnswer */
        RaceWeatherAnswer: {
            /** Advice */
            advice?: string[];
            climate?: components["schemas"]["RaceClimateAnswer"];
            /** Climate Lines */
            climate_lines?: string[];
            /** Days Until */
            days_until: number;
            /** Fluids Per Hour Ml */
            fluids_per_hour_ml?: number | null;
            /** Horizon Days */
            horizon_days: number;
            /** Location */
            location?: string;
            /** Start Time Known */
            start_time_known?: boolean;
            /** Status */
            status: string;
            weather?: components["schemas"]["RaceForecastAnswer"];
        };
        /** ReadPayload */
        ReadPayload: {
            /**
             * Read
             * @default true
             */
            read: boolean;
        };
        /** ReadinessAssessmentResponse */
        ReadinessAssessmentResponse: {
            baseline: components["schemas"]["ReadinessBaselineResponse"];
            comparison: components["schemas"]["ReadinessComparisonResponse"];
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Provider */
            provider: string;
            readiness: components["schemas"]["DailyReadinessResponse"];
        };
        /** ReadinessBaselineResponse */
        ReadinessBaselineResponse: {
            /**
             * End Date
             * Format: date
             */
            end_date: string;
            hrv: components["schemas"]["MetricBaselineResponse"];
            resting_hr: components["schemas"]["MetricBaselineResponse"];
            sleep_score: components["schemas"]["MetricBaselineResponse"];
            sleep_seconds: components["schemas"]["MetricBaselineResponse"];
            /**
             * Start Date
             * Format: date
             */
            start_date: string;
        };
        /** ReadinessComparisonResponse */
        ReadinessComparisonResponse: {
            hrv: components["schemas"]["MetricComparisonResponse"];
            resting_hr: components["schemas"]["MetricComparisonResponse"];
            sleep_score: components["schemas"]["MetricComparisonResponse"];
            sleep_seconds: components["schemas"]["MetricComparisonResponse"];
        };
        /** ReadinessSignalResponse */
        ReadinessSignalResponse: {
            /** Current Value */
            current_value: number | null;
            /** Level */
            level: string;
            /** Metric */
            metric: string;
            /** Note */
            note?: string | null;
            /** Reason */
            reason: string;
            /** Reference Value */
            reference_value: number | null;
        };
        /** RecordAnswer */
        RecordAnswer: {
            /** Kind */
            kind: string;
            /** Label */
            label: string;
            /** Text */
            text: string;
            /** Title */
            title: string;
        };
        /** RecoveryHeartRatePoint */
        RecoveryHeartRatePoint: {
            /**
             * Day
             * Format: date
             */
            day: string;
            /** Drop Bpm */
            drop_bpm: number;
            /** Start Bpm */
            start_bpm: number;
            /** Two Min Bpm */
            two_min_bpm: number;
        };
        /** RecoveryHeartRateResponse */
        RecoveryHeartRateResponse: {
            /** Message */
            message?: string | null;
            /** Readings */
            readings: components["schemas"]["RecoveryHeartRatePoint"][];
            /** Recent Drop */
            recent_drop?: number | null;
            /** Trend */
            trend?: string | null;
            /** Usual Drop */
            usual_drop?: number | null;
        };
        /** RegisterRequest */
        RegisterRequest: {
            /**
             * Accept Terms
             * @default false
             */
            accept_terms: boolean;
            /** Email */
            email: string;
            /** First Name */
            first_name: string;
            /** Invitation Token */
            invitation_token?: string | null;
            /** Last Name */
            last_name: string;
            /** Pin */
            pin: string;
        };
        /** RegisterResponse */
        RegisterResponse: {
            /** Email */
            email: string;
            /** Username */
            username: string;
        };
        /** RegularityDayResponse */
        RegularityDayResponse: {
            /**
             * Day
             * Format: date
             */
            day: string;
            /** Level */
            level: number;
            /** Load */
            load: number;
        };
        /** RegularityResponse */
        RegularityResponse: {
            /** Active Days */
            active_days: number;
            /** Days */
            days: components["schemas"]["RegularityDayResponse"][];
            /** Streak Weeks */
            streak_weeks: number;
        };
        /** ReminderPayload */
        ReminderPayload: {
            /** Note */
            note?: string | null;
            /** Race Id */
            race_id?: string | null;
            /**
             * Remind At
             * Format: time
             * @default 09:00:00
             */
            remind_at: string;
            /**
             * Remind On
             * Format: date
             */
            remind_on: string;
            /** Title */
            title: string;
        };
        /** ReminderResponse */
        ReminderResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Note */
            note: string | null;
            /** Race Id */
            race_id: string | null;
            /** Race Name */
            race_name: string | null;
            /** Remind At */
            remind_at: string;
            /**
             * Remind On
             * Format: date
             */
            remind_on: string;
            /** Sent */
            sent: boolean;
            /** Sent At */
            sent_at: string | null;
            /** Title */
            title: string;
            /**
             * Unread
             * @default false
             */
            unread: boolean;
        };
        /** RepetitionPaceResponse */
        RepetitionPaceResponse: {
            /** Distance M */
            distance_m: number;
            /** Flat Pace */
            flat_pace?: number | null;
            /** Gap */
            gap: number;
            /** Heart Rate */
            heart_rate?: number | null;
            /** Number */
            number: number;
            /** Pace */
            pace: number;
            /** Seconds */
            seconds: number;
            /** Status */
            status: string;
        };
        /**
         * RepetitionReviewResponse
         * @description Allure de chaque répétition, en secondes par kilomètre.
         */
        RepetitionReviewResponse: {
            /** Fastest */
            fastest: number;
            /** Rows */
            rows: components["schemas"]["RepetitionPaceResponse"][];
            /** Slowest */
            slowest: number;
            /** Summary */
            summary: string;
        };
        /** ReplyPayload */
        ReplyPayload: {
            /** Reply */
            reply: string;
        };
        /** RequestRow */
        RequestRow: {
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Email */
            email: string;
            /** First Name */
            first_name: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Last Name */
            last_name: string;
            /** Message */
            message: string | null;
            /** Status */
            status: string;
        };
        /** ResetPinRequest */
        ResetPinRequest: {
            /** Pin */
            pin: string;
        };
        /** ResolutionUpdate */
        ResolutionUpdate: {
            /** Resolved */
            resolved: boolean;
        };
        /** ReturnPlanResponse */
        ReturnPlanResponse: {
            /** Advice */
            advice: string[];
            /** Can Validate */
            can_validate: boolean;
            /** Clearance Confirmed */
            clearance_confirmed: boolean | null;
            /** Completed On */
            completed_on: string | null;
            /**
             * Constraint Id
             * Format: uuid
             */
            constraint_id: string;
            /** Current Step */
            current_step: number | null;
            /** Disruption Days */
            disruption_days: number;
            /**
             * End Date
             * Format: date
             */
            end_date: string;
            /** Feels Ready */
            feels_ready: boolean | null;
            /** Headline */
            headline: string;
            /**
             * Kind
             * @enum {string}
             */
            kind: "injury" | "illness";
            /** Notes */
            notes: string | null;
            /** Requires Clearance */
            requires_clearance: boolean;
            /** Setbacks */
            setbacks: number;
            /**
             * Start Date
             * Format: date
             */
            start_date: string;
            /**
             * Status
             * @enum {string}
             */
            status: "stopped" | "returning" | "final_check" | "completed";
            /** Steps */
            steps: components["schemas"]["ReturnStepResponse"][];
            /** Symptoms Free */
            symptoms_free: boolean | null;
            /** Usual Weekly Minutes */
            usual_weekly_minutes: number | null;
            /** Validate From */
            validate_from: string | null;
        };
        /** ReturnStatusResponse */
        ReturnStatusResponse: {
            plan: components["schemas"]["ReturnPlanResponse"] | null;
        };
        /** ReturnStepResponse */
        ReturnStepResponse: {
            /** Guidance */
            guidance: string[];
            /** Index */
            index: number;
            /** Longest Run Minutes */
            longest_run_minutes: number | null;
            /** Sessions */
            sessions: string;
            /**
             * State
             * @enum {string}
             */
            state: "done" | "current" | "locked";
            /** Title */
            title: string;
            /** Volume Share */
            volume_share: number;
            /** Weekly Minutes */
            weekly_minutes: number | null;
        };
        /** ReviewPointResponse */
        ReviewPointResponse: {
            /** Text */
            text: string;
            /** Title */
            title: string;
        };
        /** RouteDraft */
        RouteDraft: {
            /** Anchors */
            anchors: [
                number,
                number
            ][];
            /** Legs */
            legs: components["schemas"]["RouteLeg"][];
            /** Name */
            name: string;
            /** Waypoints */
            waypoints?: components["schemas"]["RouteWaypoint"][];
        };
        /** RouteLeg */
        RouteLeg: {
            /**
             * Mode
             * @enum {string}
             */
            mode: "trail" | "road" | "straight" | "import";
            /** Points */
            points: [
                number,
                number,
                number | null
            ][];
        };
        /** RouteResponse */
        RouteResponse: {
            /** Anchors */
            anchors: [
                number,
                number
            ][];
            /** Distance Km */
            distance_km: number;
            /** Elevation Gain M */
            elevation_gain_m: number | null;
            /** Elevation Loss M */
            elevation_loss_m: number | null;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Legs */
            legs: components["schemas"]["RouteLeg"][];
            /** Name */
            name: string;
            /** Preview */
            preview: [
                number,
                number
            ][];
            /**
             * Updated At
             * Format: date-time
             */
            updated_at: string;
            /** Waypoints */
            waypoints: components["schemas"]["RouteWaypoint"][];
        };
        /** RouteSummary */
        RouteSummary: {
            /** Distance Km */
            distance_km: number;
            /** Elevation Gain M */
            elevation_gain_m: number | null;
            /** Elevation Loss M */
            elevation_loss_m: number | null;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
            /** Preview */
            preview: [
                number,
                number
            ][];
            /**
             * Updated At
             * Format: date-time
             */
            updated_at: string;
        };
        /** RouteWaypoint */
        RouteWaypoint: {
            /** Latitude */
            latitude: number;
            /** Longitude */
            longitude: number;
            /** Name */
            name: string;
        };
        /** RunningTipItem */
        RunningTipItem: {
            /** Text */
            text: string;
            /** Title */
            title: string;
        };
        /** SavedActivityRoute */
        SavedActivityRoute: {
            /** Complete */
            complete: boolean;
            /** Created */
            created: boolean;
            /** Id */
            id: string;
            /** Name */
            name: string;
        };
        /** SavedPayload */
        SavedPayload: {
            /** Exercises */
            exercises: components["schemas"]["PlannedExercise"][];
            /** Name */
            name: string;
        };
        /** SavedStrengthAnswer */
        SavedStrengthAnswer: {
            /** Exercises */
            exercises: components["schemas"]["GuidedExercise"][];
            /** Id */
            id: string;
            /** Last Done On */
            last_done_on: string | null;
            /** Minutes */
            minutes: number;
            /** Name */
            name: string;
            /** Warmup */
            warmup: components["schemas"]["GuidedExercise"][];
        };
        /** SchedulePayload */
        SchedulePayload: {
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Exercises */
            exercises: components["schemas"]["PlannedExercise"][];
            /** Title */
            title: string;
        };
        /** ScheduleRequest */
        ScheduleRequest: {
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Test */
            test: string;
        };
        /** SearchCategoryResponse */
        SearchCategoryResponse: {
            /** Items */
            items: components["schemas"]["SearchHitResponse"][];
            /** Key */
            key: string;
            /** Label */
            label: string;
            /** Total */
            total: number;
        };
        /** SearchHitResponse */
        SearchHitResponse: {
            /** Date */
            date: string | null;
            /** Path */
            path: string;
            /** Score */
            score: number;
            /** Subtitle */
            subtitle: string | null;
            /** Title */
            title: string;
        };
        /** SearchResponse */
        SearchResponse: {
            /** Categories */
            categories: components["schemas"]["SearchCategoryResponse"][];
            /** Query */
            query: string;
        };
        /** SegmentPassagesAnswer */
        SegmentPassagesAnswer: {
            /** Count */
            count: number;
            /** Efforts */
            efforts: components["schemas"]["PassageEffortAnswer"][];
            /** End Distance M */
            end_distance_m: number;
            /** Kind */
            kind: string;
            /** Rank */
            rank: number;
            /** Start Distance M */
            start_distance_m: number;
        };
        /**
         * SessionBriefResponse
         * @description L'essentiel d'une séance à faire.
         */
        SessionBriefResponse: {
            /** Fuel Minutes */
            fuel_minutes?: number[];
            /**
             * Key Alert
             * @default false
             */
            key_alert: boolean;
            /** Key Detail */
            key_detail?: string | null;
            /** Key Title */
            key_title?: string | null;
            /** Tiles */
            tiles?: components["schemas"]["SessionBriefTileResponse"][];
        };
        /** SessionBriefTileResponse */
        SessionBriefTileResponse: {
            /** Category */
            category: string;
            /** Detail */
            detail: string;
            /** Text */
            text: string;
            /** Title */
            title: string;
        };
        /** SessionChangePayload */
        SessionChangePayload: {
            /**
             * Action
             * @enum {string}
             */
            action: "move" | "cancel";
            /** Kind */
            kind?: ("move" | "exchange") | null;
            /**
             * Mode
             * @default day
             * @enum {string}
             */
            mode: "day" | "plan";
            /** Target Date */
            target_date?: string | null;
        };
        /**
         * SessionDebriefInsightsResponse
         * @description Contexte, comparaison et suite (débriefs depuis le 2026-12-12).
         */
        SessionDebriefInsightsResponse: {
            coach?: components["schemas"]["CoachNoteResponse"] | null;
            /** Comparison */
            comparison?: string | null;
            /**
             * Context
             * @default []
             */
            context: string[];
            /** Next Step */
            next_step?: string | null;
            repetitions?: components["schemas"]["RepetitionReviewResponse"] | null;
        };
        /** SessionExecutionDebriefResponse */
        SessionExecutionDebriefResponse: {
            /**
             * Activity Id
             * Format: uuid
             */
            activity_id: string;
            /**
             * Analyzed At
             * Format: date-time
             */
            analyzed_at: string;
            /** Attention Points */
            attention_points: string[];
            /** Debriefing */
            debriefing: string;
            /** Derived Results */
            derived_results: {
                [key: string]: unknown;
            }[];
            /** Goal Type */
            goal_type: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            insights?: components["schemas"]["SessionDebriefInsightsResponse"] | null;
            /** Metrics */
            metrics: components["schemas"]["SessionExecutionMetricResponse"][];
            /** Objective */
            objective: string;
            /** Overall Status */
            overall_status: string;
            /** Strengths */
            strengths: string[];
            /** Technical Status */
            technical_status: string | null;
            /**
             * Training Session Id
             * Format: uuid
             */
            training_session_id: string;
        };
        /** SessionExecutionMetricResponse */
        SessionExecutionMetricResponse: {
            /** Actual Value */
            actual_value?: number | null;
            /** Delta */
            delta?: number | null;
            /** Delta Percent */
            delta_percent?: number | null;
            /** Importance */
            importance: string;
            /** Key */
            key: string;
            /** Label */
            label: string;
            /** Message */
            message?: string | null;
            /** Status */
            status: string;
            /** Target Maximum */
            target_maximum?: number | null;
            /** Target Minimum */
            target_minimum?: number | null;
            /** Unit */
            unit?: string | null;
        };
        /** SessionGearRequest */
        SessionGearRequest: {
            /** Gear Ids */
            gear_ids?: string[];
        };
        /** SessionGearResponse */
        SessionGearResponse: {
            /** Gear Ids */
            gear_ids: string[];
        };
        /** SessionGuidanceIntensityTargetResponse */
        SessionGuidanceIntensityTargetResponse: {
            /** Label */
            label: string;
            /** Maximum */
            maximum: number;
            /** Minimum */
            minimum: number;
            /** Pace Fastest Seconds Per Km */
            pace_fastest_seconds_per_km?: number | null;
            /** Pace Slowest Seconds Per Km */
            pace_slowest_seconds_per_km?: number | null;
            /** Reference */
            reference: string;
            /** Speed Max Kmh */
            speed_max_kmh?: number | null;
            /** Speed Min Kmh */
            speed_min_kmh?: number | null;
            /** Unit */
            unit: string;
        };
        /** SessionGuidanceIntervalResponse */
        SessionGuidanceIntervalResponse: {
            /** Recovery */
            recovery?: string | null;
            /** Work */
            work: string;
        };
        /** SessionGuidanceResponse */
        SessionGuidanceResponse: {
            /** Analysis Targets */
            analysis_targets: string[];
            brief?: components["schemas"]["SessionBriefResponse"] | null;
            /** Coach Rationale */
            coach_rationale: string;
            /** Cooldown */
            cooldown: components["schemas"]["SessionGuidanceStepResponse"][];
            /** Drills */
            drills?: string | null;
            /** Execution Advice */
            execution_advice: string[];
            /** Exercises */
            exercises?: components["schemas"]["StrengthExerciseResponse"][];
            /** Main Set */
            main_set: components["schemas"]["SessionGuidanceStepResponse"][];
            /** Objective */
            objective: string;
            /** Personal Advice */
            personal_advice?: components["schemas"]["SessionPersonalAdviceResponse"][];
            /** Preparation */
            preparation: string[];
            /** Session Type */
            session_type: string;
            /** Terrain Recommendation */
            terrain_recommendation: string;
            /** Warmup */
            warmup: components["schemas"]["SessionGuidanceStepResponse"][];
            /** Warmup Exercises */
            warmup_exercises?: components["schemas"]["StrengthExerciseResponse"][];
            /** Warnings */
            warnings: string[];
        };
        /** SessionGuidanceStepResponse */
        SessionGuidanceStepResponse: {
            /** Cue */
            cue?: string | null;
            /** Description */
            description: string;
            /** Duration Minutes */
            duration_minutes?: number | null;
            /**
             * Guide
             * @default heart_rate
             */
            guide: string;
            /** Heart Rate Target */
            heart_rate_target?: string | null;
            /** Intensity Target */
            intensity_target?: string | null;
            /** Intensity Targets */
            intensity_targets?: components["schemas"]["SessionGuidanceIntensityTargetResponse"][];
            /**
             * Interval Rounds
             * @default 1
             */
            interval_rounds: number;
            /** Intervals */
            intervals?: components["schemas"]["SessionGuidanceIntervalResponse"][];
            /** Recovery Description */
            recovery_description?: string | null;
            /** Repetition Fast Seconds */
            repetition_fast_seconds?: number | null;
            /** Repetition Slow Seconds */
            repetition_slow_seconds?: number | null;
            /** Repetitions */
            repetitions?: number | null;
            /** Title */
            title: string;
            /** Work Distance Meters */
            work_distance_meters?: number | null;
            /** Work Total */
            work_total?: string | null;
        };
        /** SessionLibraryAnswer */
        SessionLibraryAnswer: {
            /** Families */
            families: components["schemas"]["LibraryFamilyItem"][];
        };
        /** SessionPersonalAdviceResponse */
        SessionPersonalAdviceResponse: {
            /** Category */
            category: string;
            /** Message */
            message: string;
            /** Title */
            title: string;
        };
        /** SessionPreferencePayload */
        SessionPreferencePayload: {
            /** Name */
            name: string;
            /** Preference */
            preference?: string | null;
        };
        /** SessionPreferencesAnswer */
        SessionPreferencesAnswer: {
            /** Preferences */
            preferences: {
                [key: string]: string;
            };
        };
        /** SessionResponse */
        SessionResponse: {
            /** Authenticated */
            authenticated: boolean;
        };
        /** SessionRouteResponse */
        SessionRouteResponse: {
            /** Distance Km */
            distance_km: number;
            /** Elevation Gain M */
            elevation_gain_m: number | null;
            /** Elevation Loss M */
            elevation_loss_m: number | null;
            /** Name */
            name: string;
            /**
             * Route Id
             * Format: uuid
             */
            route_id: string;
            /** Sent To Coros */
            sent_to_coros: boolean;
            /** Track */
            track: [
                number,
                number,
                number | null
            ][];
        };
        /** SessionShoeRequest */
        SessionShoeRequest: {
            /** Shoe Id */
            shoe_id?: string | null;
        };
        /** SessionShoeResponse */
        SessionShoeResponse: {
            /** Chosen */
            chosen: boolean;
            /** Proposed Id */
            proposed_id: string | null;
            /** Reason */
            reason: string | null;
            /** Shoe Id */
            shoe_id: string | null;
            /** Shoes */
            shoes: components["schemas"]["ShoeOption"][];
        };
        /** SessionStepsAnswer */
        SessionStepsAnswer: {
            /** Heart Rate Issue */
            heart_rate_issue?: string | null;
            review: components["schemas"]["StepReviewAnswer"] | null;
        };
        /** SessionSwapPayload */
        SessionSwapPayload: {
            /** Key */
            key: string;
        };
        /** SessionTargetResponse */
        SessionTargetResponse: {
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Distance Km */
            distance_km: number;
            /** Duration Minutes */
            duration_minutes: number;
            /** Elevation Gain M */
            elevation_gain_m: number;
            /** Elevation Planned */
            elevation_planned: boolean;
            /**
             * Session Id
             * Format: uuid
             */
            session_id: string;
            /** Title */
            title: string;
        };
        /** SettingsPayload */
        SettingsPayload: {
            /**
             * Actions Enabled
             * @default true
             */
            actions_enabled: boolean;
            /**
             * Model
             * @default opus
             * @enum {string}
             */
            model: "opus" | "sonnet" | "haiku";
            /**
             * Provider
             * @enum {string}
             */
            provider: "subscription" | "api_key";
            /** Secret */
            secret?: string | null;
        };
        /** Shoe */
        Shoe: {
            /**
             * Active
             * @default true
             */
            active: boolean;
            /**
             * Baseline Distance Km
             * @default 0
             */
            baseline_distance_km: number;
            /** Brand */
            brand?: string | null;
            /** Category */
            category?: string | null;
            /**
             * Distance Km
             * @default 0
             */
            distance_km: number;
            /** Id */
            id: string;
            /** Max Distance Km */
            max_distance_km?: number | null;
            /** Model */
            model: string;
            /**
             * Preferred
             * @default false
             */
            preferred: boolean;
            /** Size */
            size?: string | null;
            /** Warning Distance Km */
            warning_distance_km?: number | null;
        };
        /** ShoeOption */
        ShoeOption: {
            /** Category */
            category: string;
            /** Distance Km */
            distance_km: number;
            /** Id */
            id: string;
            /** Label */
            label: string;
            /** Last Used On */
            last_used_on: string | null;
            /** Worn */
            worn: boolean;
        };
        /** ShoeSchema */
        ShoeSchema: {
            /**
             * Active
             * @default true
             */
            active: boolean;
            /**
             * Baseline Distance Km
             * @default 0
             */
            baseline_distance_km: number;
            /** Brand */
            brand?: string | null;
            /** Category */
            category?: string | null;
            /**
             * Distance Km
             * @default 0
             */
            distance_km: number;
            /** Id */
            id: string;
            /** Max Distance Km */
            max_distance_km?: number | null;
            /** Model */
            model: string;
            /**
             * Preferred
             * @default false
             */
            preferred: boolean;
            /** Size */
            size?: string | null;
            /** Warning Distance Km */
            warning_distance_km?: number | null;
        };
        /** SizesPayload */
        SizesPayload: {
            /** Bottom */
            bottom?: string | null;
            /** Cap */
            cap?: string | null;
            /** Gloves */
            gloves?: string | null;
            /** Jacket */
            jacket?: string | null;
            /** Notes */
            notes?: string | null;
            /** Shoe */
            shoe?: string | null;
            /** Socks */
            socks?: string | null;
            /** Top */
            top?: string | null;
            /** Vest */
            vest?: string | null;
        };
        /** SleepNightAnswer */
        SleepNightAnswer: {
            /** Advice */
            advice: string;
            /** Bedtime */
            bedtime: string | null;
            /** Label */
            label: string;
            /** Measured Minutes */
            measured_minutes: number | null;
            /** Morning */
            morning: string;
            /** Score */
            score: number | null;
            /** Target Minutes */
            target_minutes: number;
        };
        /** StatusResponse */
        StatusResponse: {
            /**
             * Actions Enabled
             * @default false
             */
            actions_enabled: boolean;
            /**
             * Api Key Available
             * @default false
             */
            api_key_available: boolean;
            /** Configured */
            configured: boolean;
            /** Installed */
            installed: boolean;
            /** Model */
            model?: string | null;
            /** Provider */
            provider?: string | null;
            /**
             * Subscription Available
             * @default false
             */
            subscription_available: boolean;
            /**
             * Tone
             * @default equilibre
             */
            tone: string;
        };
        /** StepPayload */
        StepPayload: {
            /** Ok */
            ok: boolean;
        };
        /** StepReviewAnswer */
        StepReviewAnswer: {
            /** Done Total */
            done_total: string;
            /** Notes */
            notes: string[];
            /** Planned Total */
            planned_total: string;
            /** Rows */
            rows: components["schemas"]["StepRowAnswer"][];
            /** Source */
            source: string;
            /** Summary */
            summary: string;
        };
        /** StepRowAnswer */
        StepRowAnswer: {
            /** Done */
            done: string;
            /** Heart Rate */
            heart_rate: string | null;
            /** Kind */
            kind: string;
            /** Label */
            label: string;
            /** Note */
            note: string | null;
            /** Pace */
            pace: string | null;
            /** Planned */
            planned: string;
            /** Planned Target */
            planned_target: string | null;
            /** Verdict */
            verdict: string;
        };
        /** StockInput */
        StockInput: {
            /** Servings */
            servings: number;
        };
        /** StreamsViewAnswer */
        StreamsViewAnswer: {
            /** Available */
            available: boolean;
            /** Chart */
            chart: components["schemas"]["ChartPointAnswer"][];
            /** Heart Rate Zones */
            heart_rate_zones: components["schemas"]["ZoneTimeAnswer"][];
            /** Laps */
            laps: components["schemas"]["LapAnswer"][];
        };
        /**
         * StrengthActivity
         * @description Sortie de la montre associée par l'athlète.
         */
        StrengthActivity: {
            /** Average Heart Rate */
            average_heart_rate: number | null;
            /** Calories */
            calories: number | null;
            /** Minutes */
            minutes: number | null;
            /** Name */
            name: string;
            /** Provider */
            provider: string;
            /** Provider Activity Id */
            provider_activity_id: string;
        };
        /** StrengthDoneAnswer */
        StrengthDoneAnswer: {
            /** Done On */
            done_on: string;
            /** Session Id */
            session_id: string | null;
        };
        /** StrengthEquipment */
        StrengthEquipment: {
            /** Equipment */
            equipment: string[];
        };
        /** StrengthExerciseResponse */
        StrengthExerciseResponse: {
            /** Avoid */
            avoid?: string | null;
            /** Breath */
            breath?: string | null;
            /** How */
            how?: string | null;
            /** Name */
            name: string;
            /** Reps */
            reps: string;
            /** Sets */
            sets: number;
        };
        /** StrengthFeelingAnswer */
        StrengthFeelingAnswer: {
            /** Feeling */
            feeling: string;
            /** Note */
            note: string;
        };
        /** StrengthHistoryItem */
        StrengthHistoryItem: {
            /** Date */
            date: string;
            /** Exercises */
            exercises: components["schemas"]["GuidedExercise"][];
            /** Key */
            key: string;
            /** Kind */
            kind: string;
            /** Minutes */
            minutes: number | null;
            /** Session Id */
            session_id: string | null;
            /** Title */
            title: string;
            /** Warmup */
            warmup: components["schemas"]["GuidedExercise"][];
        };
        /** StrengthLogItem */
        StrengthLogItem: {
            /** Count */
            count: number;
            /** Done On */
            done_on: string;
            /** Title */
            title: string;
        };
        /** StrengthOverviewAnswer */
        StrengthOverviewAnswer: {
            /** History */
            history: components["schemas"]["StrengthHistoryItem"][];
            stats: components["schemas"]["StrengthStats"];
            /** Week */
            week: components["schemas"]["StrengthWeekItem"][];
        };
        /** StrengthStats */
        StrengthStats: {
            /** Last 30 Days */
            last_30_days: number;
            /** Last Done On */
            last_done_on: string | null;
            /** Month */
            month: number;
            /** Weeks */
            weeks: components["schemas"]["StrengthWeekCount"][];
        };
        /** StrengthWeekCount */
        StrengthWeekCount: {
            /** Count */
            count: number;
            /** Week Start */
            week_start: string;
        };
        /** StrengthWeekItem */
        StrengthWeekItem: {
            activity: components["schemas"]["StrengthActivity"] | null;
            /** Date */
            date: string;
            /** Exercises */
            exercises: components["schemas"]["GuidedExercise"][];
            /** Key */
            key: string;
            /** Kind */
            kind: string;
            /** Minutes */
            minutes: number | null;
            /** Session Id */
            session_id: string | null;
            /** Status */
            status: string;
            /** Title */
            title: string;
            /** Warmup */
            warmup: components["schemas"]["GuidedExercise"][];
        };
        /** SuggestionJobResponse */
        SuggestionJobResponse: {
            /** Distance Km */
            distance_km: number;
            /** Done */
            done: boolean;
            /** Elevation Gain M */
            elevation_gain_m: number;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Percent */
            percent: number;
            /** Problem */
            problem: string | null;
            /** Suggestions */
            suggestions: components["schemas"]["SuggestionResponse"][];
            /**
             * Surface
             * @enum {string}
             */
            surface: "trail" | "road";
            /** Tolerance Percent */
            tolerance_percent: number;
        };
        /** SuggestionRequest */
        SuggestionRequest: {
            /** Distance Km */
            distance_km: number;
            /** Elevation Gain M */
            elevation_gain_m: number;
            /** Start */
            start: [
                number,
                number
            ];
            /**
             * Surface
             * @default trail
             * @enum {string}
             */
            surface: "trail" | "road";
            /**
             * Tolerance Percent
             * @default 15
             * @enum {integer}
             */
            tolerance_percent: 10 | 15 | 20;
        };
        /** SuggestionResponse */
        SuggestionResponse: {
            /** Anchors */
            anchors: [
                number,
                number
            ][];
            /** Distance Km */
            distance_km: number;
            /** Elevation Gain M */
            elevation_gain_m: number | null;
            /** Elevation Loss M */
            elevation_loss_m: number | null;
            /** Estimated Minutes */
            estimated_minutes: number;
            /** Legs */
            legs: components["schemas"]["RouteLeg"][];
            /** Paved Percent */
            paved_percent: number | null;
            /** Preview */
            preview: [
                number,
                number
            ][];
            /** Within Tolerance */
            within_tolerance: boolean;
        };
        /** SwapOptionAnswer */
        SwapOptionAnswer: {
            /** Description */
            description: string | null;
            /** Distance Km */
            distance_km: number | null;
            /** Duration Minutes */
            duration_minutes: number;
            /** Intensity */
            intensity: string | null;
            /** Key */
            key: string;
            /** Kind */
            kind: string;
            /** Summary */
            summary: string;
            /** Title */
            title: string;
            /** Type */
            type: string;
        };
        /** SwapOptionsAnswer */
        SwapOptionsAnswer: {
            /** Options */
            options: components["schemas"]["SwapOptionAnswer"][];
        };
        /** TestResponse */
        TestResponse: {
            /** Error */
            error: string | null;
            /** Ok */
            ok: boolean;
        };
        /** TestSuggestionAnswer */
        TestSuggestionAnswer: {
            suggestion: components["schemas"]["TestSuggestionItem"] | null;
        };
        /** TestSuggestionItem */
        TestSuggestionItem: {
            /** Date */
            date: string | null;
            /** Last Tested */
            last_tested: string | null;
            /** Replaces Session Id */
            replaces_session_id: string | null;
            /** Runs Done */
            runs_done: number | null;
            /** Runs Needed */
            runs_needed: number | null;
            /** Test */
            test: string;
            /** Title */
            title: string;
            /** Why */
            why: string;
        };
        /** ThresholdSuggestionResponse */
        ThresholdSuggestionResponse: {
            /** Activity Count */
            activity_count: number;
            /** Current Threshold Bpm */
            current_threshold_bpm?: number | null;
            /** Current Zone Max Bpm */
            current_zone_max_bpm: {
                [key: string]: number;
            };
            /** Lactate Threshold Bpm */
            lactate_threshold_bpm: number;
            /** Proposed Zone Max Bpm */
            proposed_zone_max_bpm: {
                [key: string]: number;
            };
            /** Reason */
            reason: string;
        };
        /** TimeTrial */
        TimeTrial: {
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Distance Km */
            distance_km: number;
            /** Id */
            id: string;
            /** Name */
            name: string;
            /** Status */
            status: string;
        };
        /** TodaySessionResponse */
        TodaySessionResponse: {
            /** Done */
            done: boolean;
            /** Duration Minutes */
            duration_minutes: number;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
        };
        /** TokenPayload */
        TokenPayload: {
            /** Token */
            token: string;
        };
        /** TonePayload */
        TonePayload: {
            /**
             * Tone
             * @enum {string}
             */
            tone: "equilibre" | "bienveillant" | "exigeant" | "motivant" | "direct" | "pedagogue";
        };
        /** TotalsResponse */
        TotalsResponse: {
            /** Activities */
            activities: number;
            /** Distance Km */
            distance_km: number;
            /** First Activity */
            first_activity?: string | null;
            /** Races */
            races: number;
        };
        /** TrainingActivityCandidateResponse */
        TrainingActivityCandidateResponse: {
            /** Best Match */
            best_match: boolean;
            /** Distance M */
            distance_m: number | null;
            /** Distance Score */
            distance_score: number | null;
            /** Duration Score */
            duration_score: number | null;
            /** Elevation Gain M */
            elevation_gain_m: number | null;
            /** Elevation Score */
            elevation_score: number | null;
            /** Feel */
            feel: number | null;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Match Score */
            match_score: number;
            /** Moving Time Seconds */
            moving_time_seconds: number | null;
            /** Name */
            name: string;
            /** Provider */
            provider: string;
            /** Provider Activity Id */
            provider_activity_id: string;
            /** Sport Matches */
            sport_matches: boolean;
            /** Sport Score */
            sport_score: number;
            /** Sport Type */
            sport_type: string;
            /** Start At Local */
            start_at_local: string | null;
        };
        /** TrainingAvailableActivityResponse */
        TrainingAvailableActivityResponse: {
            /** Distance M */
            distance_m?: number | null;
            /** Elevation Gain M */
            elevation_gain_m?: number | null;
            /** Feel */
            feel?: number | null;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Moving Time Seconds */
            moving_time_seconds?: number | null;
            /** Name */
            name: string;
            /** Provider */
            provider: string;
            /** Provider Activity Id */
            provider_activity_id: string;
            /** Sport Type */
            sport_type: string;
            /** Start At Local */
            start_at_local?: string | null;
            /** Training Load */
            training_load?: number | null;
        };
        /** TrainingBlockResponse */
        TrainingBlockResponse: {
            focus: components["schemas"]["TrainingFocusResponse"] | null;
            review: components["schemas"]["BlockReviewResponse"] | null;
        };
        /** TrainingEquipmentProposalResponse */
        TrainingEquipmentProposalResponse: {
            /** Activity Category */
            activity_category: string;
            /**
             * Activity Id
             * Format: uuid
             */
            activity_id: string;
            /** Selected Shoe Id */
            selected_shoe_id: string | null;
            /** Shoes */
            shoes: components["schemas"]["TrainingEquipmentShoeResponse"][];
        };
        /** TrainingEquipmentShoeResponse */
        TrainingEquipmentShoeResponse: {
            /** Brand */
            brand?: string | null;
            /** Category */
            category?: string | null;
            /** Id */
            id: string;
            /** Model */
            model: string;
            /** Preferred */
            preferred: boolean;
        };
        /** TrainingFocusResponse */
        TrainingFocusResponse: {
            /**
             * Applies From
             * Format: date
             */
            applies_from: string;
            /** Effect */
            effect: string | null;
            /** Key */
            key: string;
            /** Label */
            label: string | null;
            /**
             * Race Day
             * Format: date
             */
            race_day: string;
            /** Race Name */
            race_name: string;
            /** Reason */
            reason: string | null;
        };
        /** TrainingSessionActivityUpdate */
        TrainingSessionActivityUpdate: {
            /** Activity Id */
            activity_id: string | null;
        };
        /** TrainingSessionCreate */
        TrainingSessionCreate: {
            /** Activity Id */
            activity_id?: string | null;
            /**
             * Date
             * Format: date
             */
            date: string;
            /**
             * Description
             * @default
             */
            description: string;
            /** Distance Km */
            distance_km?: number | null;
            /** Duration Minutes */
            duration_minutes: number;
            /** Elevation Gain M */
            elevation_gain_m?: number | null;
            /** Heart Rate Zone */
            heart_rate_zone?: string | null;
            /**
             * Intensity
             * @default
             */
            intensity: string;
            /** Intervals Event Id */
            intervals_event_id?: string | null;
            /** Intervals External Id */
            intervals_external_id?: string | null;
            /** Intervals Last Synced At */
            intervals_last_synced_at?: string | null;
            /** Intervals Payload Hash */
            intervals_payload_hash?: string | null;
            /** Intervals Sync Error */
            intervals_sync_error?: string | null;
            /** Intervals Sync Status */
            intervals_sync_status?: string | null;
            /** Sport Type */
            sport_type: string;
            /**
             * Status
             * @default completed
             */
            status: string;
            /** Title */
            title: string;
            /**
             * Type
             * @default supplementary
             */
            type: string;
        };
        /** TrainingSessionResponse */
        TrainingSessionResponse: {
            /** Activity Id */
            activity_id: string | null;
            /** Coros Last Synced At */
            coros_last_synced_at?: string | null;
            /** Coros Scheduled Date */
            coros_scheduled_date?: string | null;
            /** Coros Sync Error */
            coros_sync_error?: string | null;
            /** Coros Sync Started At */
            coros_sync_started_at?: string | null;
            /** Coros Sync Status */
            coros_sync_status?: string | null;
            /**
             * Date
             * Format: date
             */
            date: string;
            /**
             * Deletable
             * @default false
             */
            deletable: boolean;
            /** Description */
            description: string;
            /** Distance Km */
            distance_km: number | null;
            /** Duration Minutes */
            duration_minutes: number;
            /** Elevation Gain M */
            elevation_gain_m: number | null;
            /** Heart Rate Zone */
            heart_rate_zone: string | null;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Intensity */
            intensity: string;
            /** Intervals Event Id */
            intervals_event_id?: string | null;
            /** Intervals External Id */
            intervals_external_id?: string | null;
            /** Intervals Last Synced At */
            intervals_last_synced_at?: string | null;
            /** Intervals Payload Hash */
            intervals_payload_hash?: string | null;
            /** Intervals Sync Error */
            intervals_sync_error?: string | null;
            /** Intervals Sync Status */
            intervals_sync_status?: string | null;
            /** Prescription */
            prescription?: {
                [key: string]: unknown;
            } | null;
            /** Sport Type */
            sport_type: string;
            /** Status */
            status: string;
            /** Title */
            title: string;
            /** Type */
            type: string;
        };
        /** TrainingSessionStatusUpdate */
        TrainingSessionStatusUpdate: {
            /** Status */
            status: string;
        };
        /**
         * TrainingSessionValidateRequest
         * @description Activité et matériel choisis par l'athlète.
         */
        TrainingSessionValidateRequest: {
            /**
             * Activity Id
             * Format: uuid
             */
            activity_id: string;
            /** Shoe Id */
            shoe_id?: string | null;
        };
        /** TrainingSessionValidationResponse */
        TrainingSessionValidationResponse: {
            analysis: components["schemas"]["SessionExecutionDebriefResponse"];
            session: components["schemas"]["TrainingSessionResponse"];
        };
        /**
         * TrainingStatsResponse
         * @description Statistiques d'entraînement réellement effectué.
         */
        TrainingStatsResponse: {
            /** Activities Count */
            activities_count: number;
            /**
             * End Date
             * Format: date
             */
            end_date: string;
            /** Estimated Load */
            estimated_load: number;
            /** Manual Sessions Count */
            manual_sessions_count: number;
            /** Measured Load */
            measured_load: number;
            /** Sessions Count */
            sessions_count: number;
            /**
             * Start Date
             * Format: date
             */
            start_date: string;
            /** Total Distance Km */
            total_distance_km: number;
            /** Total Duration Minutes */
            total_duration_minutes: number;
            /** Total Elevation Gain M */
            total_elevation_gain_m: number;
            /** Total Load */
            total_load: number;
        };
        /** TrainingTrendsResponse */
        TrainingTrendsResponse: {
            /** Fitness */
            fitness: components["schemas"]["FitnessPointResponse"][];
            /** Reference Hr */
            reference_hr: number;
            /** Summary */
            summary: string[];
            /** Weeks */
            weeks: components["schemas"]["TrendWeekResponse"][];
        };
        /** TrendWeekResponse */
        TrendWeekResponse: {
            /** Elevation Gain M */
            elevation_gain_m: number;
            /** Fatigue Atl */
            fatigue_atl: number | null;
            /** Fitness Ctl */
            fitness_ctl: number | null;
            /** Hrv */
            hrv: number | null;
            /** Pace At Reference Hr */
            pace_at_reference_hr: number | null;
            /** Resting Hr */
            resting_hr: number | null;
            /** Running Km */
            running_km: number;
            /** Running Minutes */
            running_minutes: number;
            /** Sessions */
            sessions: number;
            /** Total Minutes */
            total_minutes: number;
            /** Training Load */
            training_load: number | null;
            /**
             * Week Start
             * Format: date
             */
            week_start: string;
        };
        /** UnreadResponse */
        UnreadResponse: {
            /** Count */
            count: number;
        };
        /** UpdateAccountStatusRequest */
        UpdateAccountStatusRequest: {
            /** Active */
            active: boolean;
        };
        /** UpdateAdminRequest */
        UpdateAdminRequest: {
            /** Is Admin */
            is_admin: boolean;
        };
        /** ValidationError */
        ValidationError: {
            /** Context */
            ctx?: Record<string, never>;
            /** Input */
            input?: unknown;
            /** Location */
            loc: (string | number)[];
            /** Message */
            msg: string;
            /** Error Type */
            type: string;
        };
        /** WarmupRequest */
        WarmupRequest: {
            /** Minutes */
            minutes: number;
        };
        /** Watch */
        Watch: {
            /**
             * Active
             * @default true
             */
            active: boolean;
            /** Brand */
            brand?: string | null;
            /** Id */
            id: string;
            /** Model */
            model: string;
        };
        /** WatchLapsAnswer */
        WatchLapsAnswer: {
            /** Laps */
            laps: components["schemas"]["LapAnswer"][];
        };
        /** WatchRemoval */
        WatchRemoval: {
            /** Date */
            date: string;
            /** Title */
            title: string;
        };
        /** WatchSchema */
        WatchSchema: {
            /**
             * Active
             * @default true
             */
            active: boolean;
            /** Brand */
            brand?: string | null;
            /** Id */
            id: string;
            /** Model */
            model: string;
        };
        /** WatchSession */
        WatchSession: {
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Title */
            title: string;
        };
        /** WeatherPaceDecision */
        WeatherPaceDecision: {
            /**
             * Decision
             * @enum {string}
             */
            decision: "accept" | "decline";
        };
        /** WeatherPaceResponse */
        WeatherPaceResponse: {
            /** Adjusted */
            adjusted: [
                string,
                string
            ] | null;
            /** Message */
            message: string;
            /** On Watch */
            on_watch: boolean;
            /** Percent */
            percent: number | null;
            /** Planned */
            planned: [
                string,
                string
            ] | null;
            /** Status */
            status: string;
            /** Temperature C */
            temperature_c: number | null;
            /** Watch Message */
            watch_message?: string | null;
        };
        /** WeekOutlookItemResponse */
        WeekOutlookItemResponse: {
            /** Category */
            category: string;
            /** Message */
            message: string;
            /** Title */
            title: string;
        };
        /** WeekOutlookResponse */
        WeekOutlookResponse: {
            /** Items */
            items: components["schemas"]["WeekOutlookItemResponse"][];
            /**
             * Week Start
             * Format: date
             */
            week_start: string;
        };
        /** WeekProgressResponse */
        WeekProgressResponse: {
            /** Completed Sessions */
            completed_sessions: number;
            /** Done Minutes */
            done_minutes: number;
            /**
             * Extra Minutes
             * @default 0
             */
            extra_minutes: number;
            /** Extra Sessions */
            extra_sessions: number;
            /** Planned Minutes */
            planned_minutes: number;
            /** Planned Sessions */
            planned_sessions: number;
            /** Shape Note */
            shape_note?: string | null;
            /**
             * Week Start
             * Format: date
             */
            week_start: string;
        };
        /** WeeklyReviewResponse */
        WeeklyReviewResponse: {
            /** Body */
            body?: string | null;
            /** Chips */
            chips: string[];
            /** Headline */
            headline: string;
            /** Next Label */
            next_label: string;
            /** Next Sessions */
            next_sessions: components["schemas"]["NextWeekSessionResponse"][];
            /** Next Shape Note */
            next_shape_note?: string | null;
            /** Next Text */
            next_text: string;
            /** Next Title */
            next_title: string;
            /** Progress */
            progress: components["schemas"]["ReviewPointResponse"][];
            /** Race Gap */
            race_gap?: string | null;
            /** Show On Today */
            show_on_today: boolean;
            /** Summary */
            summary: string;
            /** Trend */
            trend?: string | null;
            /**
             * Week End
             * Format: date
             */
            week_end: string;
            /**
             * Week Start
             * Format: date
             */
            week_start: string;
            /** Work */
            work: components["schemas"]["ReviewPointResponse"][];
        };
        /** WeeklyVolumeDecisionRequest */
        WeeklyVolumeDecisionRequest: {
            /** Available Minutes */
            available_minutes?: number | null;
            /**
             * Decision
             * @enum {string}
             */
            decision: "full" | "reduced";
        };
        /** WeeklyVolumeResponse */
        WeeklyVolumeResponse: {
            /** Decision */
            decision: string | null;
            /** Declared Minutes */
            declared_minutes: number | null;
            /** Done Minutes */
            done_minutes: number;
            /** Has Plan */
            has_plan: boolean;
            /** Long Run Minutes */
            long_run_minutes: number | null;
            /** Message */
            message: string | null;
            /** Overrun */
            overrun: boolean;
            /** Overrun Minutes */
            overrun_minutes: number;
            /** Planned Minutes */
            planned_minutes: number;
            /**
             * Week End
             * Format: date
             */
            week_end: string;
            /**
             * Week Start
             * Format: date
             */
            week_start: string;
        };
        /**
         * WellnessDay
         * @description Données quotidiennes de forme et récupération.
         */
        WellnessDay: {
            /** Avg Hr */
            avg_hr?: number | null;
            /** Avg Sleeping Hr */
            avg_sleeping_hr?: number | null;
            /**
             * Date
             * Format: date
             */
            date: string;
            /** Fatigue Atl */
            fatigue_atl?: number | null;
            /** Fitness Ctl */
            fitness_ctl?: number | null;
            /** Hrv */
            hrv?: number | null;
            /** Hrv Baseline */
            hrv_baseline?: number | null;
            /** Max Hr */
            max_hr?: number | null;
            /** Max Sleeping Hr */
            max_sleeping_hr?: number | null;
            /** Min Hr */
            min_hr?: number | null;
            /** Min Sleeping Hr */
            min_sleeping_hr?: number | null;
            /** Provider */
            provider: string;
            /** Provider Updated At */
            provider_updated_at?: string | null;
            /** Ramp Rate */
            ramp_rate?: number | null;
            /** Readiness Percent */
            readiness_percent?: number | null;
            /** Resting Hr */
            resting_hr?: number | null;
            /** Sleep Awake Seconds */
            sleep_awake_seconds?: number | null;
            /** Sleep Deep Seconds */
            sleep_deep_seconds?: number | null;
            /** Sleep Light Seconds */
            sleep_light_seconds?: number | null;
            /** Sleep Quality */
            sleep_quality?: number | null;
            /** Sleep Rem Seconds */
            sleep_rem_seconds?: number | null;
            /** Sleep Score */
            sleep_score?: number | null;
            /** Sleep Seconds */
            sleep_seconds?: number | null;
            /** Spo2 */
            spo2?: number | null;
            /** Steps */
            steps?: number | null;
            /** Stored At */
            stored_at?: string | null;
            /** Stress Avg */
            stress_avg?: number | null;
            /** Vo2Max */
            vo2max?: number | null;
        };
        /** YearBestResponse */
        YearBestResponse: {
            /** Activity Id */
            activity_id: string;
            /**
             * Day
             * Format: date
             */
            day: string;
            /** Distance M */
            distance_m: number;
            /** Duration Seconds */
            duration_seconds: number;
            /** Label */
            label: string;
            /** Monthly */
            monthly: (number | null)[];
            /** Provider */
            provider: string;
            /** Provider Activity Id */
            provider_activity_id: string;
        };
        /** ZoneTimeAnswer */
        ZoneTimeAnswer: {
            /** Max Bpm */
            max_bpm: number;
            /** Min Bpm */
            min_bpm: number | null;
            /** Percent */
            percent: number;
            /** Seconds */
            seconds: number;
            /** Zone */
            zone: string;
        };
        /** UpdateAccountRequest */
        opencoach__api__admin_accounts__UpdateAccountRequest: {
            /** Email */
            email: string;
            /** First Name */
            first_name: string;
            /** Last Name */
            last_name: string;
            /** Username */
            username: string;
        };
        /** UpdateAccountRequest */
        opencoach__api__auth__UpdateAccountRequest: {
            /** Email */
            email: string;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    list_absences_api_absences_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AbsenceResponse"][];
                };
            };
        };
    };
    create_absence_api_absences_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AbsencePayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AbsenceResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_absence_api_absences__absence_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                absence_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AbsencePayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AbsenceResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_absence_api_absences__absence_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                absence_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_my_account_api_account_delete_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeleteMyAccountRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    export_my_data_api_account_export_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["JobResponse"];
                };
            };
        };
    };
    get_my_terms_api_account_terms_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    accept_my_terms_api_account_terms_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AcceptTermsRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_activities_api_activities_get: {
        parameters: {
            query?: {
                since?: string | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Activity"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    import_fit_file_api_activities_import_fit_post: {
        parameters: {
            query?: {
                file_name?: string;
                race_id?: string | null;
                name?: string | null;
                sport?: string | null;
                archive?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FileImportAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_activity_previews_api_activities_previews_get: {
        parameters: {
            query?: {
                since?: string | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: components["schemas"]["PreviewAnswer"];
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_activity_detail_by_provider_id_api_activities_provider__provider___provider_activity_id__detail_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                provider: string;
                provider_activity_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ActivityDetailAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_compare_candidates_api_activities__activity_id__compare_candidates_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                activity_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CompareCandidatesAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_activity_compare_api_activities__activity_id__compare__other_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                activity_id: string;
                other_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ComparisonAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_activity_detail_api_activities__activity_id__detail_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                activity_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ActivityDetailAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    fetch_activity_detail_api_activities__activity_id__detail_fetch_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                activity_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailStatusAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    upload_activity_detail_api_activities__activity_id__detail_upload_post: {
        parameters: {
            query?: {
                file_name?: string;
            };
            header?: never;
            path: {
                activity_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DetailStatusAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    export_activity_gpx_api_activities__activity_id__gpx_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                activity_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_activity_name_api_activities__activity_id__name_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                activity_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ActivityNameUpdate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ActivityNameAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_activity_passages_api_activities__activity_id__passages_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                activity_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ActivityPassagesAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_activity_records_api_activities__activity_id__records_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                activity_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ActivityRecordsAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    save_activity_as_route_api_activities__activity_id__route_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                activity_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SavedActivityRoute"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_activity_shoe_api_activities__activity_id__shoe_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                activity_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ActivityShoeUpdate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ActivityEquipmentAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_activity_sport_api_activities__activity_id__sport_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                activity_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ActivitySportUpdate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ActivitySportAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_watch_laps_api_activities__activity_id__watch_laps_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                activity_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WatchLapsAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_activity_weather_api_activities__activity_id__weather_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                activity_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ActivityWeatherAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_accounts_api_admin_accounts_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminAccountResponse"][];
                };
            };
        };
    };
    update_account_api_admin_accounts__user_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                user_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["opencoach__api__admin_accounts__UpdateAccountRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminAccountResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_account_api_admin_accounts__user_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                user_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_account_status_api_admin_accounts__user_id__patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                user_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateAccountStatusRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminAccountResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_admin_right_api_admin_accounts__user_id__admin_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                user_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateAdminRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminAccountResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    reset_pin_api_admin_accounts__user_id__pin_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                user_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ResetPinRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminAccountResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_feedback_api_admin_feedback_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminFeedbackList"];
                };
            };
        };
    };
    delete_feedback_api_admin_feedback__message_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                message_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    mark_feedback_read_api_admin_feedback__message_id__read_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                message_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReadPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminFeedbackResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    reply_feedback_api_admin_feedback__message_id__reply_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                message_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReplyPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminFeedbackResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_server_health_api_admin_health_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    list_invitations_api_admin_invitations_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminInvitations"];
                };
            };
        };
    };
    send_invitation_api_admin_invitations_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["InvitationCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InvitationCreated"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    decline_api_admin_invitations_requests__request_id__decline_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                request_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    revoke_api_admin_invitations__invitation_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                invitation_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_admin_legal_api_admin_legal_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    put_admin_legal_api_admin_legal_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LegalSettingsRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_mail_settings_api_admin_mail_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MailSettingsResponse"];
                };
            };
        };
    };
    put_mail_settings_api_admin_mail_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MailSettingsRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MailSettingsResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    test_mail_settings_api_admin_mail_test_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MailTestRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: string;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_monitoring_api_admin_monitoring_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MonitoringResponse"];
                };
            };
        };
    };
    put_monitoring_api_admin_monitoring_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MonitoringRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MonitoringResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    post_test_api_admin_monitoring_test__kind__post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TestResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    admin_overview_api_admin_overview_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OverviewResponse"];
                };
            };
        };
    };
    list_problems_api_admin_problems_get: {
        parameters: {
            query?: {
                status?: "open" | "resolved";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemList"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    resolve_all_problems_api_admin_problems_resolve_all_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    set_problem_resolution_api_admin_problems__problem_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                problem_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ResolutionUpdate"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_tunnel_api_admin_tunnel_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    restart_tunnel_api_admin_tunnel_restart_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    stop_tunnel_api_admin_tunnel_stop_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    put_tunnel_token_api_admin_tunnel_token_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TokenPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_account_api_auth_account_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountResponse"];
                };
            };
        };
    };
    update_account_api_auth_account_patch: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["opencoach__api__auth__UpdateAccountRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    change_pin_api_auth_change_pin_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ChangePinRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChangePinResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    login_api_auth_login_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LoginRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessionResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    logout_api_auth_logout_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessionResponse"];
                };
            };
        };
    };
    logout_all_api_auth_logout_all_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessionResponse"];
                };
            };
        };
    };
    register_api_auth_register_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RegisterRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RegisterResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    session_api_auth_session_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessionResponse"];
                };
            };
        };
    };
    setup_status_api_auth_setup_status_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: boolean;
                    };
                };
            };
        };
    };
    list_backups_api_backups_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BackupResponse"][];
                };
            };
        };
    };
    create_backup_api_backups_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["JobResponse"];
                };
            };
        };
    };
    get_backup_export_api_backups_export_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    run_backup_export_api_backups_export_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["JobResponse"];
                };
            };
        };
    };
    put_backup_export_encryption_api_backups_export_encryption_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BackupEncryptionPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_backup_export_encryption_api_backups_export_encryption_delete: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    put_backup_export_settings_api_backups_export_settings_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BackupExportPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    test_backup_export_api_backups_export_test_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BackupExportPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    restore_uploaded_backup_api_backups_restore_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BackupRestoreResponse"];
                };
            };
        };
    };
    get_backup_status_api_backups_status_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BackupStatusResponse"];
                };
            };
        };
    };
    delete_backup_api_backups__filename__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                filename: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    download_backup_api_backups__filename__download_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                filename: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    restore_existing_backup_api_backups__filename__restore_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                filename: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BackupRestoreResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_budget_api_budget_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    create_entry_api_budget_entries_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EntryCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_entry_api_budget_entries__entry_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                entry_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EntryUpdate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_entry_api_budget_entries__entry_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                entry_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    races_feed_api_calendar_feed__token__ics_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                token: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_races_feed_api_calendar_races_feed_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    regenerate_races_feed_api_calendar_races_feed_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    revoke_races_feed_api_calendar_races_feed_delete: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    search_climbs_api_climbs_get: {
        parameters: {
            query: {
                lat: number;
                lon: number;
                low: number;
                high: number;
                radius?: number;
                min_length?: number;
                downhill?: boolean;
                online?: boolean | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    climb_route_api_climbs_route_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClimbRouteRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    session_target_api_climbs_session__session_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    apply_workout_api_climbs_session__session_id__apply_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ApplyWorkoutRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    extend_warmup_api_climbs_session__session_id__warmup_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["WarmupRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    climb_workout_api_climbs_workout_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClimbWorkoutRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    post_chat_api_coach_ai_chat_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ChatPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_conversations_api_coach_ai_conversations_get: {
        parameters: {
            query?: {
                q?: string | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ConversationSummary"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_conversations_api_coach_ai_conversations_delete: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    get_page_conversation_api_coach_ai_conversations_for_page_get: {
        parameters: {
            query: {
                kind: string;
                id: string;
                provider?: string | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PageConversation"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_conversation_api_coach_ai_conversations__conversation_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                conversation_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ConversationResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_conversation_api_coach_ai_conversations__conversation_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                conversation_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_memories_api_coach_ai_memories_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemoryResponse"][];
                };
            };
        };
    };
    post_memory_api_coach_ai_memories_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MemoryPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemoryResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    remove_memory_api_coach_ai_memories__memory_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                memory_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    put_proposal_state_api_coach_ai_messages__message_id__proposals__proposal_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                message_id: string;
                proposal_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProposalStatePayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    put_settings_api_coach_ai_settings_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SettingsPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StatusResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_settings_api_coach_ai_settings_delete: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    test_settings_api_coach_ai_settings_test_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    get_status_api_coach_ai_status_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StatusResponse"];
                };
            };
        };
    };
    start_subscription_login_api_coach_ai_subscription_login_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    cancel_subscription_login_api_coach_ai_subscription_login_delete: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    finish_subscription_login_api_coach_ai_subscription_login_finish_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LoginFinishPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StatusResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    put_tone_api_coach_ai_tone_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TonePayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StatusResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_breathing_api_coach_breathing_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BreathingAnswer"];
                };
            };
        };
    };
    save_daily_checkin_api_coach_check_in_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DailyCheckInPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DailyCheckInStateResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_daily_checkin_history_api_coach_check_in_history_get: {
        parameters: {
            query?: {
                days?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DailyCheckInHistoryDay"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_today_daily_checkin_api_coach_check_in_today_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DailyCheckInStateResponse"] | null;
                };
            };
        };
    };
    get_today_sessions_api_coach_check_in_today_sessions_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TodaySessionResponse"][];
                };
            };
        };
    };
    decline_daily_adaptation_api_coach_check_in__checkin_id__adaptation_decline_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                checkin_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdaptationProposalResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_drills_api_coach_drills_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DrillsAnswer"];
                };
            };
        };
    };
    get_exercises_api_coach_exercises_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ExerciseCatalogAnswer"];
                };
            };
        };
    };
    post_field_test_api_coach_field_tests_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ScheduleRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FieldTestScheduled"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_gym_sessions_api_coach_gym_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GymAnswer"];
                };
            };
        };
    };
    get_hiit_sessions_api_coach_hiit_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HiitAnswer"];
                };
            };
        };
    };
    get_session_library_api_coach_library_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessionLibraryAnswer"];
                };
            };
        };
    };
    get_session_preferences_api_coach_library_preferences_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessionPreferencesAnswer"];
                };
            };
        };
    };
    put_session_preference_api_coach_library_preferences_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SessionPreferencePayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessionPreferencesAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_mobility_api_coach_mobility_get: {
        parameters: {
            query?: {
                week?: string | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MobilityAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    post_mobility_done_api_coach_mobility_done_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MobilityDonePayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_pending_sessions_api_coach_pending_sessions_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PendingSessionResponse"][];
                };
            };
        };
    };
    get_programme_api_coach_programme_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProgrammeResponse"];
                };
            };
        };
    };
    create_programme_api_coach_programme_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProgrammeResponse"];
                };
            };
        };
    };
    get_proprioception_api_coach_proprioception_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DrillsAnswer"];
                };
            };
        };
    };
    get_return_to_training_api_coach_return_to_training_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReturnStatusResponse"];
                };
            };
        };
    };
    declare_stop_api_coach_return_to_training_declare_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeclarePayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReturnStatusResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    extend_stop_api_coach_return_to_training__constraint_id__extend_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                constraint_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ExtendPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReturnStatusResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    record_final_check_api_coach_return_to_training__constraint_id__final_check_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                constraint_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FinalCheckPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReturnStatusResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    mark_recovered_api_coach_return_to_training__constraint_id__recovered_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                constraint_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReturnStatusResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    record_step_api_coach_return_to_training__constraint_id__step_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                constraint_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StepPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReturnStatusResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    post_alternatives_api_coach_strength_alternatives_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AlternativesPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AlternativesAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    post_done_api_coach_strength_done_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DonePayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StrengthDoneAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    post_feeling_api_coach_strength_feeling_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FeelingPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StrengthFeelingAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    post_generate_api_coach_strength_generate_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GeneratePayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GeneratedStrengthAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_mine_api_coach_strength_mine_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MyStrengthAnswer"];
                };
            };
        };
    };
    post_mine_api_coach_strength_mine_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SavedPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SavedStrengthAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    put_mine_api_coach_strength_mine__saved_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                saved_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SavedPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SavedStrengthAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_mine_api_coach_strength_mine__saved_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                saved_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_optional_api_coach_strength_optional_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OptionalStrengthAnswer"];
                };
            };
        };
    };
    post_optional_api_coach_strength_optional_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AddedStrength"];
                };
            };
        };
    };
    get_overview_api_coach_strength_overview_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StrengthOverviewAnswer"];
                };
            };
        };
    };
    post_schedule_api_coach_strength_schedule_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SchedulePayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AddedStrength"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_test_suggestion_api_coach_test_suggestion_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TestSuggestionAnswer"];
                };
            };
        };
    };
    get_today_coach_decision_api_coach_today_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CoachTodayResponse"];
                };
            };
        };
    };
    get_training_block_api_coach_training_block_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrainingBlockResponse"];
                };
            };
        };
    };
    get_coach_trajectory_api_coach_trajectory_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CoachTrajectoryResponse"] | null;
                };
            };
        };
    };
    get_weekly_plan_api_coach_weekly_plan_get: {
        parameters: {
            query: {
                week_start: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CoachWeeklyPlanResponse"] | null;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_weekly_review_api_coach_weekly_review_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WeeklyReviewResponse"] | null;
                };
            };
        };
    };
    get_week_outlook_api_coach_weeks__week_start__outlook_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                week_start: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WeekOutlookResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_week_progress_api_coach_weeks__week_start__progress_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                week_start: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WeekProgressResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_weekly_volume_api_coach_weeks__week_start__volume_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                week_start: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WeeklyVolumeResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    decide_weekly_volume_api_coach_weeks__week_start__volume_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                week_start: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["WeeklyVolumeDecisionRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WeeklyVolumeResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_documents_api_documents_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentsResponse"];
                };
            };
        };
    };
    put_document_api_documents__kind__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DocumentUpdate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_document_api_documents__kind__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_document_file_api_documents__kind__files__side__get: {
        parameters: {
            query?: {
                download?: boolean;
            };
            header?: never;
            path: {
                kind: string;
                side: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    put_document_file_api_documents__kind__files__side__put: {
        parameters: {
            query?: {
                file_name?: string;
            };
            header?: never;
            path: {
                kind: string;
                side: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentFileInfo"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_document_file_api_documents__kind__files__side__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: string;
                side: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    lookup_equipment_barcode_api_equipment_barcode__code__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BarcodeLookup"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    remember_equipment_barcode_api_equipment_barcode__code__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BarcodeRemember"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_gear_api_equipment_gear_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GearResponse"][];
                };
            };
        };
    };
    create_gear_api_equipment_gear_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GearInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GearResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_gear_categories_api_equipment_gear_categories_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: string;
                    }[];
                };
            };
        };
    };
    update_gear_api_equipment_gear__gear_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                gear_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GearInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GearResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_gear_api_equipment_gear__gear_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                gear_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_purchase_proofs_api_equipment_proofs_get: {
        parameters: {
            query?: {
                kind?: ("shoe" | "bike" | "watch" | "gear") | null;
                ref_id?: string | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PurchaseProofResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    add_purchase_proof_api_equipment_proofs_post: {
        parameters: {
            query: {
                kind: "shoe" | "bike" | "watch" | "gear";
                ref_id: string;
                purchased_on?: string | null;
                file_name?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PurchaseProofResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_purchase_proof_api_equipment_proofs__proof_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                proof_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_purchase_proof_file_api_equipment_proofs__proof_id__file_get: {
        parameters: {
            query?: {
                download?: boolean;
            };
            header?: never;
            path: {
                proof_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_sizes_api_equipment_sizes_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SizesPayload"];
                };
            };
        };
    };
    put_sizes_api_equipment_sizes_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SizesPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SizesPayload"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_watch_details_api_equipment_watches__watch_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                watch_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_my_feedback_api_feedback_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FeedbackResponse"][];
                };
            };
        };
    };
    send_feedback_api_feedback_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FeedbackPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FeedbackResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    health_api_health_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: string;
                    };
                };
            };
        };
    };
    readiness_api_health_ready_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
        };
    };
    get_coros_connection_api_integrations_coros_connection_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    get_coros_fitness_status_api_integrations_coros_fitness_status_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    poll_coros_oauth_api_integrations_coros_oauth_poll_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: string | boolean;
                    };
                };
            };
        };
    };
    start_coros_oauth_api_integrations_coros_oauth_start_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: string;
                    };
                };
            };
        };
    };
    update_coros_settings_api_integrations_coros_settings_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CorosSettingsUpdate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    sync_coros_history_api_integrations_coros_sync_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    start_coros_sync_api_integrations_coros_sync_start_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: string;
                    };
                };
            };
        };
    };
    get_coros_sync_status_api_integrations_coros_sync_status__job_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                job_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    test_coros_connection_api_integrations_coros_test_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    push_training_session_to_coros_api_integrations_coros_workouts__session_id__push_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CorosWorkoutPushRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_intervals_connection_api_integrations_intervals_connection_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IntervalsConnectionResponse"];
                };
            };
        };
    };
    save_intervals_connection_api_integrations_intervals_connection_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["IntervalsConnectionUpdate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IntervalsConnectionResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    test_intervals_connection_api_integrations_intervals_connection_test_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["IntervalsConnectionTest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IntervalsConnectionTestResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    test_saved_intervals_connection_api_integrations_intervals_connection_test_saved_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["IntervalsWebCookieTest"] | null;
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IntervalsConnectionTestResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    sync_intervals_api_integrations_intervals_sync_post: {
        parameters: {
            query?: {
                days?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: string | number;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    start_initial_intervals_sync_api_integrations_intervals_sync_initial_start_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: string;
                    };
                };
            };
        };
    };
    get_initial_intervals_sync_status_api_integrations_intervals_sync_initial_status__job_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                job_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: string | number | null;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    ask_invitation_api_invitations_request_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["InvitationAsk"];
            };
        };
        responses: {
            /** @description Successful Response */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: boolean;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    preview_invitation_api_invitations__token__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                token: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InvitationPreview"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_job_api_jobs__job_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                job_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["JobResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    download_job_file_api_jobs__job_id__file_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                job_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_legal_api_legal_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    get_map_preferences_api_map_preferences_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MapPreferences"];
                };
            };
        };
    };
    put_map_preferences_api_map_preferences_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MapPreferences"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MapPreferences"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_heatmap_api_maps_heatmap_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    get_home_api_maps_home_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HomePlace"] | null;
                };
            };
        };
    };
    put_home_api_maps_home_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HomePlace"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HomePlace"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_home_api_maps_home_delete: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    list_notifications_api_notifications_get: {
        parameters: {
            query?: {
                unread_only?: boolean;
                limit?: number;
                offset?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NotificationListResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_all_notifications_api_notifications_all_delete: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: number;
                    };
                };
            };
        };
    };
    get_notification_preferences_api_notifications_preferences_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    put_notification_preferences_api_notifications_preferences_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    [key: string]: boolean;
                };
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    mark_all_read_api_notifications_read_all_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: number;
                    };
                };
            };
        };
    };
    delete_notification_api_notifications__notification_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                notification_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    mark_notification_read_api_notifications__notification_id__read_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                notification_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    lookup_barcode_api_nutrition_barcode__code__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_consumption_api_nutrition_consumption_get: {
        parameters: {
            query?: {
                session_id?: string | null;
                activity_id?: string | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    save_consumption_api_nutrition_consumption_put: {
        parameters: {
            query?: {
                session_id?: string | null;
                activity_id?: string | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ConsumptionInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_products_api_nutrition_products_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProductResponse"][];
                };
            };
        };
    };
    create_product_api_nutrition_products_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProductInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProductResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_product_api_nutrition_products__product_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                product_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProductInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProductResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_product_api_nutrition_products__product_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                product_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    merge_duplicate_api_nutrition_products__product_id__merge_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                product_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MergeInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProductResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    correct_stock_api_nutrition_products__product_id__stock_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                product_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StockInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProductResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    report_browser_problem_api_problems_browser_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BrowserProblem"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_profile_api_profile_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AthleteProfile"];
                };
            };
        };
    };
    update_profile_api_profile_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AthleteProfileSchema"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AthleteProfile"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_profile_estimates_api_profile_estimates_get: {
        parameters: {
            query?: {
                age?: number | null;
                max_heart_rate?: number | null;
                resting_heart_rate?: number | null;
                race_km?: number | null;
                race_seconds?: number | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_goal_api_profile_goal_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GoalResponse"];
                };
            };
        };
    };
    update_goal_api_profile_goal_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GoalInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GoalResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    apply_chrono_api_profile_goal_chrono_vma_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GoalResponse"];
                };
            };
        };
    };
    get_level_suggestion_api_profile_level_suggestion_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LevelSuggestionResponse"] | null;
                };
            };
        };
    };
    post_level_suggestion_api_profile_level_suggestion_apply_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LevelSuggestionApplyRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_pace_suggestion_api_profile_pace_suggestion_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaceSuggestionResponse"] | null;
                };
            };
        };
    };
    post_pace_suggestion_api_profile_pace_suggestion_apply_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PaceSuggestionApplyRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_pps_api_profile_pps_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PpsResponse"] | null;
                };
            };
        };
    };
    put_pps_api_profile_pps_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PpsInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PpsResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_pps_api_profile_pps_delete: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    get_certificate_api_profile_pps_certificate_get: {
        parameters: {
            query?: {
                download?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    put_certificate_api_profile_pps_certificate_put: {
        parameters: {
            query?: {
                file_name?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CertificateInfo"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_certificate_api_profile_pps_certificate_delete: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    get_strength_equipment_api_profile_strength_equipment_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StrengthEquipment"];
                };
            };
        };
    };
    put_strength_equipment_api_profile_strength_equipment_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StrengthEquipment"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StrengthEquipment"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_threshold_suggestion_api_profile_threshold_suggestion_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ThresholdSuggestionResponse"] | null;
                };
            };
        };
    };
    list_push_devices_api_push_devices_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PushEndpointInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: {
                            [key: string]: unknown;
                        }[];
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_push_device_api_push_devices__device_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                device_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: boolean;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_push_preferences_api_push_preferences_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PushPreferencesInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: boolean;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_push_preferences_api_push_preferences_read_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PushEndpointInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: boolean;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_public_key_api_push_public_key_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: string;
                    };
                };
            };
        };
    };
    subscribe_api_push_subscriptions_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PushSubscriptionInput"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: boolean;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    unsubscribe_api_push_subscriptions_delete: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PushSubscriptionDelete"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: boolean;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    send_test_notification_api_push_test_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    list_races_api_races_get: {
        parameters: {
            query?: {
                start?: string | null;
                end?: string | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RaceResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    create_race_api_races_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RaceCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RaceResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_race_api_races__race_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                race_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RaceResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_race_api_races__race_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                race_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RaceUpdate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RaceResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_race_api_races__race_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                race_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_race_acclimatization_api_races__race_id__acclimatization_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                race_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RaceAcclimatizationAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_race_candidate_activities_api_races__race_id__candidate_activities_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                race_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RaceActivityCandidateResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_course_api_races__race_id__course_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                race_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RaceCourseResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    upload_course_api_races__race_id__course_put: {
        parameters: {
            query?: {
                file_name?: string;
            };
            header?: never;
            path: {
                race_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RaceCourseResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    remove_course_api_races__race_id__course_delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                race_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    send_course_to_coros_api_races__race_id__course_coros_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                race_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    download_course_gpx_api_races__race_id__course_gpx_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                race_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_race_debrief_api_races__race_id__debrief_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                race_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RaceDebriefResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_race_gear_api_races__race_id__gear_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                race_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RaceGearAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_race_meals_api_races__race_id__meals_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                race_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RaceMealsAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_race_plan_api_races__race_id__plan_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                race_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RacePlanResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_previous_edition_api_races__race_id__previous_edition_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                race_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PreviousEditionAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_race_sleep_api_races__race_id__sleep_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                race_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RaceSleepAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_race_weather_api_races__race_id__weather_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                race_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RaceWeatherAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_today_readiness_api_readiness_today_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReadinessAssessmentResponse"];
                };
            };
        };
    };
    list_reminders_api_reminders_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReminderResponse"][];
                };
            };
        };
    };
    create_reminder_api_reminders_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReminderPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReminderResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    unread_reminders_api_reminders_unread_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UnreadResponse"];
                };
            };
        };
    };
    update_reminder_api_reminders__reminder_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                reminder_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReminderPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReminderResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_reminder_api_reminders__reminder_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                reminder_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_routes_api_routes_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RouteSummary"][];
                };
            };
        };
    };
    create_route_api_routes_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RouteDraft"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RouteResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    import_gpx_api_routes_import_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RouteDraft"];
                };
            };
        };
    };
    get_leg_api_routes_leg_get: {
        parameters: {
            query: {
                /** @description latitude,longitude */
                start: string;
                /** @description latitude,longitude */
                end: string;
                mode?: "trail" | "road" | "straight";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LegResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_places_api_routes_places_get: {
        parameters: {
            query: {
                q: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlaceResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_session_targets_api_routes_session_targets_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessionTargetResponse"][];
                };
            };
        };
    };
    create_suggestions_api_routes_suggestions_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SuggestionRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuggestionJobResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_suggestions_api_routes_suggestions__job_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                job_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuggestionJobResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_route_api_routes__route_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                route_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RouteResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_route_api_routes__route_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                route_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RouteDraft"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RouteResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_route_api_routes__route_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                route_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    send_route_to_watch_api_routes__route_id__coros_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                route_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    export_gpx_api_routes__route_id__gpx_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                route_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_share_api_routes__route_id__share_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                route_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    put_share_api_routes__route_id__share_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                route_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    remove_share_api_routes__route_id__share_delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                route_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    search_api_search_get: {
        parameters: {
            query?: {
                q?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SearchResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_season_review_api_season_review_get: {
        parameters: {
            query?: {
                year?: number | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    email_season_review_api_season_review_email_post: {
        parameters: {
            query?: {
                year?: number | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["JobResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_month_report_api_season_review_month_get: {
        parameters: {
            query: {
                year: number;
                month: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    shared_page_api_share_routes__token__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                token: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/html": string;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    shared_image_api_share_routes__token__card_png_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                token: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    shared_gpx_api_share_routes__token__gpx_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                token: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_automated_tasks_api_system_tasks_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    list_training_sessions_api_training_sessions_get: {
        parameters: {
            query: {
                start: string;
                end: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrainingSessionResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    create_training_session_api_training_sessions_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TrainingSessionCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrainingSessionResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_available_activities_api_training_sessions_available_activities_get: {
        parameters: {
            query: {
                date: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrainingAvailableActivityResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_training_session_api_training_sessions__session_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrainingSessionResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_training_session_api_training_sessions__session_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_training_session_activity_api_training_sessions__session_id__activity_patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TrainingSessionActivityUpdate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrainingSessionResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_candidate_activities_api_training_sessions__session_id__candidate_activities_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrainingActivityCandidateResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    change_session_api_training_sessions__session_id__change_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SessionChangePayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChangeAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_change_options_api_training_sessions__session_id__change_options_get: {
        parameters: {
            query?: {
                mode?: "day" | "plan";
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChangeOptionsAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_training_session_debrief_api_training_sessions__session_id__debrief_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessionExecutionDebriefResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_training_session_equipment_proposal_api_training_sessions__session_id__equipment_proposal_get: {
        parameters: {
            query: {
                activity_id: string;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrainingEquipmentProposalResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_field_test_api_training_sessions__session_id__field_test_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FieldTestAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    post_field_test_apply_api_training_sessions__session_id__field_test_apply_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FieldTestAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_session_gear_api_training_sessions__session_id__gear_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessionGearResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    put_session_gear_api_training_sessions__session_id__gear_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SessionGearRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessionGearResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_training_session_guidance_api_training_sessions__session_id__guidance_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessionGuidanceResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    send_session_to_intervals_api_training_sessions__session_id__intervals_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IntervalsSendResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    reopen_training_session_api_training_sessions__session_id__reopen_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrainingSessionResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_session_route_api_training_sessions__session_id__route_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessionRouteResponse"] | null;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    put_session_route_api_training_sessions__session_id__route_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AttachRouteRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_session_route_api_training_sessions__session_id__route_delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_session_shoe_api_training_sessions__session_id__shoe_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessionShoeResponse"] | null;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    put_session_shoe_api_training_sessions__session_id__shoe_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SessionShoeRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessionShoeResponse"] | null;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_training_session_status_api_training_sessions__session_id__status_patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TrainingSessionStatusUpdate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrainingSessionResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    session_steps_api_training_sessions__session_id__steps_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessionStepsAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    swap_session_api_training_sessions__session_id__swap_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SessionSwapPayload"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_swap_options_api_training_sessions__session_id__swap_options_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SwapOptionsAnswer"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    validate_training_session_api_training_sessions__session_id__validate_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TrainingSessionValidateRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrainingSessionValidationResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_weather_pace_api_training_sessions__session_id__weather_pace_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WeatherPaceResponse"] | null;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    post_weather_pace_api_training_sessions__session_id__weather_pace_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["WeatherPaceDecision"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WeatherPaceResponse"] | null;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_training_stats_api_training_stats_get: {
        parameters: {
            query: {
                start: string;
                end: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrainingStatsResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_best_efforts_api_training_stats_best_efforts_get: {
        parameters: {
            query?: {
                year?: number | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BestEffortsResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_climb_efficiency_api_training_stats_climb_efficiency_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    get_coros_records_api_training_stats_coros_records_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    get_endurance_api_training_stats_endurance_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EnduranceResponse"];
                };
            };
        };
    };
    get_feeling_load_api_training_stats_feeling_load_get: {
        parameters: {
            query?: {
                days?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FeelingLoadResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_form_projection_api_training_stats_form_projection_get: {
        parameters: {
            query?: {
                race_id?: string | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FormProjectionResponse"] | null;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_load_monitoring_api_training_stats_load_monitoring_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LoadMonitoringResponse"];
                };
            };
        };
    };
    get_race_predictions_api_training_stats_predictions_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    get_recovery_heart_rate_api_training_stats_recovery_heart_rate_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RecoveryHeartRateResponse"];
                };
            };
        };
    };
    get_regularity_api_training_stats_regularity_get: {
        parameters: {
            query?: {
                weeks?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RegularityResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_sleep_regularity_api_training_stats_sleep_regularity_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    } | null;
                };
            };
        };
    };
    get_sleep_stages_api_training_stats_sleep_stages_get: {
        parameters: {
            query: {
                day: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    } | null;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_totals_api_training_stats_totals_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TotalsResponse"];
                };
            };
        };
    };
    get_training_trends_api_training_stats_trends_get: {
        parameters: {
            query?: {
                weeks?: number;
                all?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrainingTrendsResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_latest_wellness_api_wellness_latest_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WellnessDay"];
                };
            };
        };
    };
    get_recovery_assessment_api_wellness_recovery_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
        };
    };
    get_wellness_trends_api_wellness_trends_get: {
        parameters: {
            query?: {
                days?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
}
