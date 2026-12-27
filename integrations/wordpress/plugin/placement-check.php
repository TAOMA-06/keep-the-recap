<?php
/**
 * Plugin Name: Placement Check
 * Description: Compare a published image at two screen widths with a photo in your Media Library.
 * Version: 0.1.0
 * Requires at least: 6.6
 * Requires PHP: 7.4
 * License: Apache-2.0
 * Plugin URI: https://github.com/TAOMA-06/keep-the-recap/tree/main/integrations/wordpress
 */

namespace KeepTheRecap\PlacementCheck;

defined( 'ABSPATH' ) || exit;

const VERSION = '0.1.0';
const SLUG    = 'ktr-placement-check';

function allowed( $post ) {
    return $post instanceof \WP_Post
        && in_array( $post->post_type, array( 'post', 'page' ), true )
        && 'publish' === $post->post_status
        && '' === $post->post_password
        && is_post_publicly_viewable( $post )
        && current_user_can( 'upload_files' )
        && current_user_can( 'edit_post', $post->ID );
}

function row_action( $actions, $post ) {
    if ( allowed( $post ) ) {
        $link = add_query_arg(
            array( 'page' => SLUG, 'publication' => $post->ID ),
            admin_url( 'tools.php' )
        );
        $actions['ktr_placement'] = '<a href="' . esc_url( $link ) . '">Check images</a>';
    }
    return $actions;
}
add_filter( 'post_row_actions', __NAMESPACE__ . '\\row_action', 10, 2 );
add_filter( 'page_row_actions', __NAMESPACE__ . '\\row_action', 10, 2 );

function publication() {
    // The only parameter is a post ID for a read-only view.
    $id = isset( $_GET['publication'] ) && is_string( $_GET['publication'] ) ? absint( $_GET['publication'] ) : 0;
    return $id ? get_post( $id ) : null;
}

function register_screen() {
    $hook = add_management_page( 'Placement Check', 'Placement Check', 'upload_files', SLUG, __NAMESPACE__ . '\\screen' );
    if ( ! $hook ) {
        return;
    }
    add_action(
        'admin_enqueue_scripts',
        static function ( $current ) use ( $hook ) {
            if ( $current !== $hook ) {
                return;
            }
            wp_enqueue_style( SLUG, plugins_url( 'admin.css', __FILE__ ), array(), VERSION );
            if ( allowed( publication() ) ) {
                wp_enqueue_media();
                wp_enqueue_script( SLUG, plugins_url( 'admin.js', __FILE__ ), array( 'wp-api-fetch', 'media-editor' ), VERSION, true );
            }
        }
    );
}
add_action( 'admin_menu', __NAMESPACE__ . '\\register_screen' );

function screen() {
    if ( ! current_user_can( 'upload_files' ) ) {
        wp_die( 'You need media access to use Placement Check.' );
    }
    $post = publication();
    ?>
    <div id="placement-check" class="wrap">
        <h1>Placement Check</h1>
        <?php if ( ! allowed( $post ) || ! get_permalink( $post ) ) : ?>
            <p>Open <a href="<?php echo esc_url( admin_url( 'edit.php' ) ); ?>">Posts</a> or
            <a href="<?php echo esc_url( admin_url( 'edit.php?post_type=page' ) ); ?>">Pages</a>.
            Choose <strong>Check images</strong> under a published item you can edit. Password-protected items are excluded.</p>
        <?php else : ?>
            <div class="ktr-panel" data-url="<?php echo esc_url( get_permalink( $post ) ); ?>">
                <div class="ktr-header">
                    <h2><?php echo esc_html( get_the_title( $post ) ?: 'Untitled publication' ); ?></h2>
                    <a href="<?php echo esc_url( get_permalink( $post ) ); ?>" target="_blank" rel="noreferrer">View publication ↗</a>
                </div>
                <p>Does this page use the photo you chose at both widths? Check a published image without editing the post.</p>
                <div class="ktr-controls">
                    <label for="ktr-target">Image on this page</label>
                    <select id="ktr-target" disabled><option>Reading images…</option></select>
                    <span id="ktr-label">Expected photo</span>
                    <div class="ktr-picker" role="group" aria-labelledby="ktr-label">
                        <button id="ktr-pick" type="button" class="button" disabled>Choose from Media Library</button>
                        <span id="ktr-file" aria-live="polite">No photo selected</span>
                    </div>
                </div>
                <div class="ktr-run">
                    <button id="ktr-run" type="button" class="button button-primary" disabled>Check both widths</button>
                    <button id="ktr-save" type="button" class="button" hidden>Download report</button>
                </div>
                <p id="ktr-result" role="status">Reading the publication…</p>
                <div id="ktr-cards"></div>
            </div>
            <p class="ktr-note">Uses your signed-in browser and the page’s normal resources. The two checks load same-site HTML with page scripts disabled. A match means the browser selected a URL listed for that Media Library item. Confirm the images visually before closing a request.</p>
        <?php endif; ?>
    </div>
    <?php
}
