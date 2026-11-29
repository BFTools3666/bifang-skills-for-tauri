#[test]
fn deep_link_accepts_only_the_restore_url() {
    assert!(validate_restore_deep_link(RESTORE_URL));
    for suffix in ["/", "?payload=1", "#section", ":1234"] {
        assert!(!validate_restore_deep_link(&(RESTORE_URL.to_owned() + suffix)));
    }
    assert!(!validate_restore_deep_link("https://restore"));
}
