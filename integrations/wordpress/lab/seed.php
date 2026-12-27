<?php
// For an empty, disposable WordPress Playground only. Never ship with the plugin.
if ( ! defined( 'KTR_DISPOSABLE_PLAYGROUND' ) || ! KTR_DISPOSABLE_PLAYGROUND ) {
    exit;
}
require_once '/wordpress/wp-load.php';
require_once ABSPATH . 'wp-admin/includes/image.php';
wp_set_current_user( 1 );

function ktr_fixture_media( $name ) {
    $bytes = file_get_contents( '/wordpress/wp-content/ktr-fixture-' . $name . '.webp' );
    $file  = wp_upload_bits( $name . '.webp', null, $bytes );
    if ( ! empty( $file['error'] ) ) {
        throw new RuntimeException( $file['error'] );
    }
    $id = wp_insert_attachment(
        array(
            'post_title'     => $name,
            'post_status'    => 'inherit',
            'post_mime_type' => 'image/webp',
        ),
        $file['file'],
        0,
        true
    );
    if ( is_wp_error( $id ) ) {
        throw new RuntimeException( $id->get_error_message() );
    }
    $meta = wp_generate_attachment_metadata( $id, $file['file'] );
    wp_update_attachment_metadata( $id, $meta );
    return $id;
}

$portrait = ktr_fixture_media( 'portrait' );
$prints   = ktr_fixture_media( 'prints' );
$wide     = wp_get_attachment_url( $prints );
$small    = wp_get_attachment_image_url( $prints, 'medium' );
$old      = wp_get_attachment_url( $portrait );
if ( ! $small || $small === $wide ) {
    throw new RuntimeException( 'The Playground PHP image editor did not create a medium image.' );
}

$stories = array(
    'Inkline mobile gap' => array( $old, 'post' ),
    'Inkline repaired'   => array( $small, 'page' ),
    'Inkline missing'    => array( home_url( '/deliberately-absent.webp' ), 'post' ),
    'Inkline draft'      => array( $old, 'post', 'draft' ),
    'Inkline restricted' => array( $old, 'page', 'publish', 'fictional-fixture' ),
);
foreach ( $stories as $title => $sample ) {
    $picture = sprintf(
        '<picture id="inkline-ad"><source media="(max-width: 600px)" srcset="%s"><img src="%s" alt="Workshop sponsor artwork" width="1200" height="800"></picture>',
        esc_url( $sample[0] ),
        esc_url( $wide )
    );
    $saved = wp_insert_post(
        array(
            'post_title'    => $title,
            'post_type'     => $sample[1],
            'post_status'   => $sample[2] ?? 'publish',
            'post_password' => $sample[3] ?? '',
            'post_content'  => '<!-- wp:paragraph --><p>Become a sponsor for our next print workshop.</p><!-- /wp:paragraph -->'
                . '<!-- wp:html -->' . $picture . '<!-- /wp:html -->',
        ),
        true
    );
    if ( is_wp_error( $saved ) ) {
        throw new RuntimeException( $saved->get_error_message() );
    }
}
